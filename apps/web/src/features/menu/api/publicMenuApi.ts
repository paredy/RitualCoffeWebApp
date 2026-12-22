import { API_BASE } from '../../../shared/api/config';
import type {
  PublicMenu,
  PublicMenuCategory,
  PublicMenuProduct,
} from "../types/publicMenu";
import {
  DEFAULT_MENU_GROUPS,
  isMenuGroupId,
  type MenuGroupInfo,
} from "../types/menu";

const money = (value: unknown): value is string =>
  typeof value === "string" && /^(0|[1-9]\d*)\.\d{2}$/.test(value);
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const text = (value: unknown): value is string => typeof value === "string";
const optionalText = (value: unknown) =>
  value === undefined || value === null || text(value);
const notes = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.every(text));
const categoryIdentity = (value: unknown) =>
  object(value) &&
  text(value.id) &&
  value.id.length > 0 &&
  text(value.name) &&
  text(value.slug);

function isCategory(value: unknown): value is PublicMenuCategory {
  return (
    object(value) &&
    categoryIdentity(value) &&
    text(value.description) &&
    (value.imageUrl === null || text(value.imageUrl))
  );
}

function isOption(value: unknown) {
  return (
    object(value) &&
    text(value.code) &&
    text(value.name) &&
    money(value.price) &&
    value.isAvailable === true
  );
}

function isProduct(value: unknown): value is PublicMenuProduct {
  if (
    !object(value) ||
    !text(value.id) ||
    value.id.length === 0 ||
    !text(value.name) ||
    !text(value.slug) ||
    !text(value.description) ||
    !categoryIdentity(value.category) ||
    !isMenuGroupId(value.menuGroup) ||
    (value.categories !== undefined && (!Array.isArray(value.categories) || !value.categories.every(categoryIdentity))) ||
    value.currency !== "USD" ||
    value.isAvailable !== true ||
    !(value.imageUrl === null || text(value.imageUrl)) ||
    !Array.isArray(value.variants) ||
    !value.variants.every(isOption) ||
    !Array.isArray(value.extras) ||
    !value.extras.every(
      (extra) =>
        isOption(extra) &&
        object(extra) &&
        typeof extra.maxQuantity === "number" &&
        Number.isSafeInteger(extra.maxQuantity) &&
        extra.maxQuantity >= 1,
    )
  )
    return false;
  if (
    value.pricingType === "fixed"
      ? !money(value.price)
      : value.pricingType !== "variant" ||
        value.price !== null ||
        value.variants.length === 0
  )
    return false;
  return (
    [
      value.origin,
      value.roastLevel,
      value.extractionMethod,
      value.temperature,
    ].every(optionalText) &&
    notes(value.tastingNotes) &&
    notes(value.allergens) &&
    (value.isSpecialty === undefined || typeof value.isSpecialty === "boolean")
  );
}

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      "No pudimos cargar el menú. Inténtalo de nuevo en unos momentos.",
    );
  return response.json();
}

async function categories(signal: AbortSignal): Promise<PublicMenuCategory[]> {
  const body = await getJson(`${API_BASE}/menu/categories`, signal);
  if (
    !object(body) ||
    !Array.isArray(body.data) ||
    !body.data.every(isCategory)
  )
    throw new Error(
      "La información de categorías no tiene el formato esperado.",
    );
  return body.data;
}

async function products(signal: AbortSignal): Promise<PublicMenuProduct[]> {
  const result: PublicMenuProduct[] = [];
  const seen = new Set<string>();
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page++) {
    const body = await getJson(
      `${API_BASE}/menu/products?page=${page}&limit=50`,
      signal,
    );
    if (
      !object(body) ||
      !Array.isArray(body.data) ||
      !body.data.every(isProduct) ||
      !object(body.meta)
    )
      throw new Error(
        "La información de productos no tiene el formato esperado.",
      );
    const meta = body.meta;
    if (
      meta.page !== page ||
      meta.limit !== 50 ||
      typeof meta.total !== "number" ||
      !Number.isSafeInteger(meta.total) ||
      meta.total < 0 ||
      typeof meta.totalPages !== "number" ||
      !Number.isSafeInteger(meta.totalPages) ||
      meta.totalPages < 0 ||
      meta.totalPages !== Math.ceil(meta.total / 50)
    )
      throw new Error("No pudimos interpretar la paginación del menú.");
    if (page === 1) totalPages = meta.totalPages;
    for (const product of body.data) {
      if (!seen.has(product.id)) {
        seen.add(product.id);
        result.push(product);
      }
    }
  }
  return result;
}

function isMenuGroup(value: unknown): value is MenuGroupInfo {
  return (
    object(value) &&
    isMenuGroupId(value.id) &&
    text(value.name) &&
    value.name.length > 0 &&
    text(value.description) &&
    typeof value.sortOrder === "number" &&
    Number.isSafeInteger(value.sortOrder)
  );
}

/**
 * Group names, descriptions and order are presentation only: if they cannot be
 * loaded, the menu still renders with the default groups instead of failing.
 */
async function groups(signal: AbortSignal): Promise<MenuGroupInfo[]> {
  try {
    const body = await getJson(`${API_BASE}/menu/groups`, signal);
    if (
      object(body) &&
      Array.isArray(body.data) &&
      body.data.every(isMenuGroup) &&
      new Set(body.data.map((group) => group.id)).size === body.data.length
    ) {
      const loaded = new Map(body.data.map((group) => [group.id, group]));
      // Any group missing from the response keeps its default so no product is hidden.
      return DEFAULT_MENU_GROUPS.map((group) => loaded.get(group.id) ?? group).sort(
        (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
      );
    }
  } catch (error) {
    if (signal.aborted) throw error;
  }
  return DEFAULT_MENU_GROUPS;
}

export async function fetchPublicMenu(
  signal: AbortSignal,
): Promise<PublicMenu> {
  const [categoryList, productList, groupList] = await Promise.all([
    categories(signal),
    products(signal),
    groups(signal),
  ]);
  return { categories: categoryList, products: productList, groups: groupList };
}
