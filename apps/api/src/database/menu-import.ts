import 'reflect-metadata';
import { Mongoose, Types, mongo, type Model } from 'mongoose';
import {
  Category,
  CategorySchema,
} from '../categories/schemas/category.schema.js';
import { Product, ProductSchema } from '../products/schemas/product.schema.js';
import { CODE_PATTERN } from '../common/schema-validation.js';

export interface ImportCategory {
  name: string;
  slug: string;
}
export interface ImportProduct {
  name: string;
  slug: string;
  categorySlug: string;
  price: string;
  description: string;
  aliasSlugs?: readonly string[];
  aliasNames?: readonly string[];
}
export interface MenuImportSource {
  source: string;
  categories: readonly ImportCategory[];
  products: readonly ImportProduct[];
  unassignedExtras: readonly { name: string; price: string }[];
}
export interface MenuModels {
  categories: Model<Category>;
  products: Model<Product>;
}
interface ExistingIdentity {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  sortOrder: number;
}
interface ExistingCategory extends ExistingIdentity {
  isActive: boolean;
}
interface ExistingProduct extends ExistingIdentity {
  categoryId: Types.ObjectId;
  price: Types.Decimal128 | null;
}
export interface CategoryAction {
  source: ImportCategory;
  action: 'insert' | 'reuse' | 'conflict';
  matches: ExistingCategory[];
}
export interface ProductAction {
  source: ImportProduct;
  action: 'insert' | 'skip' | 'conflict';
  matches: ExistingProduct[];
}
export interface MenuImportPlan {
  categories: CategoryAction[];
  products: ProductAction[];
}
export interface MenuImportResult {
  plan: MenuImportPlan;
  insertedCategories: string[];
  insertedProducts: string[];
  concurrentSkips: string[];
}
export class MenuImportError extends Error {
  override name = 'MenuImportError';
}

export function normalizeMenuName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parseMenuImportArgs(
  args: string[],
): 'dry-run' | 'apply' | 'validate' | 'help' {
  const flags = args.filter((arg) => arg !== '--');
  if (flags.length === 0) return 'dry-run';
  if (
    flags.length !== 1 ||
    !['--dry-run', '--apply', '--validate', '--help'].includes(flags[0])
  ) {
    throw new MenuImportError(
      'Usa solo una opción: --dry-run, --validate, --apply o --help.',
    );
  }
  return flags[0].slice(2) as 'dry-run' | 'apply' | 'validate' | 'help';
}

export function localMenuConnection(env: Record<string, string | undefined>) {
  if (
    env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1'].includes(env.MONGO_HOST ?? '') ||
    env.MONGO_DATABASE !== 'ritual_coffee'
  ) {
    throw new MenuImportError(
      'Este comando solo admite ritual_coffee en MongoDB local y fuera de producción.',
    );
  }
  const port = env.MONGO_PORT ?? '';
  if (
    !/^\d{1,5}$/.test(port) ||
    Number(port) < 1 ||
    Number(port) > 65535 ||
    !env.MONGO_USER ||
    !env.MONGO_PASSWORD
  ) {
    throw new MenuImportError(
      'Revisa MONGO_PORT, MONGO_USER y MONGO_PASSWORD en apps/api/.env.',
    );
  }
  const host = env.MONGO_HOST!;
  const database = env.MONGO_DATABASE!;
  const uri = `mongodb://${encodeURIComponent(env.MONGO_USER)}:${encodeURIComponent(env.MONGO_PASSWORD)}@${host}:${port}/${database}?authSource=${database}`;
  return { host, port, database, uri };
}

function productData(
  source: ImportProduct,
  categoryId: Types.ObjectId,
  sortOrder: number,
) {
  return {
    name: source.name,
    slug: source.slug,
    description: source.description,
    categoryId,
    pricingType: 'fixed' as const,
    price: Types.Decimal128.fromString(source.price),
    variants: [],
    extras: [],
    imageUrl: null,
    isAvailable: true,
    isVisible: true,
    isArchived: false,
    sortOrder,
  };
}

export async function validateMenuSource(
  source: MenuImportSource,
): Promise<void> {
  // A separate disconnected Mongoose instance validates the same application schemas.
  // No collections, indexes, environment variables or connections are created here.
  const validation = new Mongoose();
  validation.set('autoCreate', false);
  validation.set('autoIndex', false);
  const categories = validation.model(Category.name, CategorySchema);
  const products = validation.model(Product.name, ProductSchema);
  const categorySlugs = new Set<string>();
  const categoryNames = new Set<string>();
  const productSlugs = new Set<string>();
  const productNames = new Set<string>();
  const checkIdentity = (name: string, slug: string) => {
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name !== name.trim() ||
      typeof slug !== 'string' ||
      !CODE_PATTERN.test(slug)
    )
      throw new MenuImportError(
        'El archivo contiene un nombre o slug inválido.',
      );
  };
  const checkPrice = (price: string) => {
    if (typeof price !== 'string' || !/^(0|[1-9]\d*)\.\d{2}$/.test(price))
      throw new MenuImportError(
        'Todos los precios deben ser cadenas no negativas con dos decimales.',
      );
  };
  if (!source.categories.length || !source.products.length)
    throw new MenuImportError(
      'El archivo debe contener categorías y productos.',
    );
  for (const category of source.categories) {
    checkIdentity(category.name, category.slug);
    const name = normalizeMenuName(category.name);
    if (categorySlugs.has(category.slug) || categoryNames.has(name))
      throw new MenuImportError('Hay categorías duplicadas en el archivo.');
    categorySlugs.add(category.slug);
    categoryNames.add(name);
    await new categories({ ...category, isActive: true }).validate();
  }
  for (const product of source.products) {
    checkIdentity(product.name, product.slug);
    checkPrice(product.price);
    if (!categorySlugs.has(product.categorySlug))
      throw new MenuImportError(
        `Categoría desconocida en el archivo: ${product.categorySlug}`,
      );
    const slugs = new Set([product.slug, ...(product.aliasSlugs ?? [])]);
    const names = new Set(
      [product.name, ...(product.aliasNames ?? [])].map(normalizeMenuName),
    );
    for (const slug of slugs) {
      if (!CODE_PATTERN.test(slug) || productSlugs.has(slug))
        throw new MenuImportError(
          `Slug o alias duplicado/inválido en el archivo: ${slug}`,
        );
      productSlugs.add(slug);
    }
    for (const name of names) {
      if (!name || productNames.has(name))
        throw new MenuImportError(
          'Hay nombres o alias de producto ambiguos en el archivo.',
        );
      productNames.add(name);
    }
    await new products(
      productData(product, new Types.ObjectId(), 0),
    ).validate();
  }
  const extraNames = new Set<string>();
  for (const extra of source.unassignedExtras) {
    checkPrice(extra.price);
    const name = normalizeMenuName(extra.name);
    if (!name || extraNames.has(name))
      throw new MenuImportError(
        'Hay extras pendientes duplicados o inválidos.',
      );
    extraNames.add(name);
  }
}

function matching<T extends ExistingIdentity>(
  source: ImportCategory & {
    aliasSlugs?: readonly string[];
    aliasNames?: readonly string[];
  },
  rows: T[],
): T[] {
  const slugs = new Set([source.slug, ...(source.aliasSlugs ?? [])]);
  const names = new Set(
    [source.name, ...(source.aliasNames ?? [])].map(normalizeMenuName),
  );
  return rows.filter(
    (row) =>
      slugs.has(row.slug) ||
      (typeof row.name === 'string' && names.has(normalizeMenuName(row.name))),
  );
}

function markSharedMatches(
  actions: Array<CategoryAction | ProductAction>,
): void {
  const counts = new Map<string, number>();
  for (const action of actions) {
    for (const match of action.matches) {
      const id = match._id.toString();
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  for (const action of actions) {
    if (action.matches.some((match) => counts.get(match._id.toString())! > 1)) {
      action.action = 'conflict';
    }
  }
}

export function buildMenuImportPlan(
  source: MenuImportSource,
  categories: ExistingCategory[],
  products: ExistingProduct[],
): MenuImportPlan {
  const categoryActions: CategoryAction[] = source.categories.map((entry) => {
    const matches = matching(entry, categories);
    return {
      source: entry,
      action:
        matches.length > 1
          ? 'conflict'
          : matches.length === 1
            ? 'reuse'
            : 'insert',
      matches,
    };
  });
  markSharedMatches(categoryActions);
  const productActions: ProductAction[] = source.products.map((entry) => {
    const matches = matching(entry, products);
    const blocked = categoryActions.some(
      (category) =>
        category.source.slug === entry.categorySlug &&
        category.action === 'conflict',
    );
    return {
      source: entry,
      action:
        matches.length > 1 || blocked
          ? 'conflict'
          : matches.length === 1
            ? 'skip'
            : 'insert',
      matches,
    };
  });
  markSharedMatches(productActions);
  return { categories: categoryActions, products: productActions };
}

async function categorySnapshot(models: MenuModels) {
  return models.categories
    .find({})
    .select({ _id: 1, name: 1, slug: 1, sortOrder: 1, isActive: 1 })
    .lean<ExistingCategory[]>()
    .exec();
}
async function productSnapshot(models: MenuModels) {
  return models.products
    .find({})
    .select({ _id: 1, name: 1, slug: 1, categoryId: 1, sortOrder: 1, price: 1 })
    .lean<ExistingProduct[]>()
    .exec();
}

async function requireUniqueSlugIndex(model: Model<Category> | Model<Product>) {
  try {
    const indexes = await model.collection.indexes();
    if (
      indexes.some(
        (index) =>
          index.unique === true &&
          index.key.slug === 1 &&
          Object.keys(index.key).length === 1 &&
          !index.partialFilterExpression &&
          !index.sparse,
      )
    )
      return;
  } catch {
    /* Report a safe actionable error, never a URI or driver connection error. */
  }
  throw new MenuImportError(
    `Falta el índice único completo de slug en ${model.collection.name}. Ejecuta db:prepare antes de aplicar.`,
  );
}

function nextOrder(rows: ExistingIdentity[]): number {
  let highest = 0;
  for (const row of rows) {
    if (!Number.isSafeInteger(row.sortOrder) || row.sortOrder < 0)
      throw new MenuImportError(
        'Hay órdenes existentes inválidos; revísalos antes de importar.',
      );
    highest = Math.max(highest, row.sortOrder);
  }
  return highest + 1;
}
const duplicateKey = (error: unknown) =>
  error instanceof mongo.MongoServerError && error.code === 11000;

export async function importMenu(
  models: MenuModels,
  source: MenuImportSource,
  options: {
    apply?: boolean;
    onInserted?: (collection: 'categories' | 'products', slug: string) => void;
  } = {},
): Promise<MenuImportResult> {
  await validateMenuSource(source);
  const [categories, products] = await Promise.all([
    categorySnapshot(models),
    productSnapshot(models),
  ]);
  const plan = buildMenuImportPlan(source, categories, products);
  const result: MenuImportResult = {
    plan,
    insertedCategories: [],
    insertedProducts: [],
    concurrentSkips: [],
  };
  if (!options.apply) return result;
  if (
    [...plan.categories, ...plan.products].some(
      (entry) => entry.action === 'conflict',
    )
  )
    throw new MenuImportError(
      'Hay coincidencias ambiguas. No se aplicó la importación; revisa la simulación.',
    );
  await Promise.all([
    requireUniqueSlugIndex(models.categories),
    requireUniqueSlugIndex(models.products),
  ]);
  let categoryOrder = nextOrder(categories);
  let productOrder = nextOrder(products);
  if (
    !Number.isSafeInteger(categoryOrder + source.categories.length) ||
    !Number.isSafeInteger(productOrder + source.products.length)
  )
    throw new MenuImportError(
      'No hay margen seguro para asignar el orden de los registros nuevos.',
    );
  const categoryIds = new Map<string, Types.ObjectId>();
  for (const entry of plan.categories) {
    let matches = matching(entry.source, await categorySnapshot(models));
    if (matches.length > 1)
      throw new MenuImportError(
        'Apareció una categoría ambigua durante la aplicación; se interrumpió el proceso.',
      );
    if (matches.length === 0) {
      try {
        const created = await models.categories.create({
          name: entry.source.name,
          slug: entry.source.slug,
          isActive: true,
          sortOrder: categoryOrder++,
        });
        categoryIds.set(entry.source.slug, created._id);
        result.insertedCategories.push(created.slug);
        options.onInserted?.('categories', created.slug);
        continue;
      } catch (error) {
        if (!duplicateKey(error)) throw error;
        matches = matching(entry.source, await categorySnapshot(models));
        if (matches.length !== 1)
          throw new MenuImportError(
            'Conflicto concurrente de categoría; vuelve a simular antes de continuar.',
          );
        result.concurrentSkips.push(entry.source.slug);
      }
    }
    categoryIds.set(entry.source.slug, matches[0]._id);
  }
  for (const entry of plan.products) {
    if (entry.action === 'skip') continue;
    const matches = matching(entry.source, await productSnapshot(models));
    if (matches.length > 1)
      throw new MenuImportError(
        'Apareció un producto ambiguo durante la aplicación; se interrumpió el proceso.',
      );
    if (matches.length === 1) {
      result.concurrentSkips.push(entry.source.slug);
      continue;
    }
    const categoryId = categoryIds.get(entry.source.categorySlug)!;
    if (!(await models.categories.exists({ _id: categoryId })))
      throw new MenuImportError(
        'Una categoría dejó de existir durante la importación; se interrumpió el proceso.',
      );
    try {
      const created = await models.products.create(
        productData(entry.source, categoryId, productOrder++),
      );
      result.insertedProducts.push(created.slug);
      options.onInserted?.('products', created.slug);
    } catch (error) {
      if (!duplicateKey(error)) throw error;
      if (matching(entry.source, await productSnapshot(models)).length !== 1)
        throw new MenuImportError(
          'Conflicto concurrente de producto; vuelve a simular antes de continuar.',
        );
      result.concurrentSkips.push(entry.source.slug);
    }
  }
  return result;
}
