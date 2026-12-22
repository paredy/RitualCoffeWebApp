import { ritualPdfMenu } from '../menu-ritual-pdf.data.js';
import type { MenuImportSource } from '../menu-import.js';
import { decimalText, insertRow, newId, type SqlDatabase } from './database.js';
import { ensureDefaultSyrupsSeeded } from '../../syrups/default-syrups.js';
import { menuGroupForCategorySlug } from '../../products/menu-group.js';

const normalized = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
type Identity = { id: string; name: string; slug: string };
const matches = (
  entry: {
    name: string;
    slug: string;
    aliasNames?: readonly string[];
    aliasSlugs?: readonly string[];
  },
  rows: Identity[],
) =>
  rows.filter(
    (row) =>
      [entry.slug, ...(entry.aliasSlugs ?? [])].includes(row.slug) ||
      [entry.name, ...(entry.aliasNames ?? [])].some(
        (name) => normalized(name) === normalized(row.name),
      ),
  );

export function validateSqlMenu(source: MenuImportSource = ritualPdfMenu) {
  const slugs = new Set<string>();
  const names = new Set<string>();
  for (const category of source.categories) {
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category.slug) ||
      category.name.length < 2 ||
      category.name.length > 80 ||
      slugs.has(category.slug)
    )
      throw new Error('Categoría inválida o duplicada');
    slugs.add(category.slug);
  }
  const productSlugs = new Set<string>();
  for (const product of source.products) {
    decimalText(product.price);
    if (
      !slugs.has(product.categorySlug) ||
      product.name.length < 2 ||
      product.name.length > 120 ||
      product.description.length > 1000
    )
      throw new Error('Producto inválido');
    for (const slug of new Set([product.slug, ...(product.aliasSlugs ?? [])])) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || productSlugs.has(slug))
        throw new Error('Slug ambiguo');
      productSlugs.add(slug);
    }
    for (const name of new Set(
      [product.name, ...(product.aliasNames ?? [])].map(normalized),
    )) {
      if (!name || names.has(name)) throw new Error('Nombre ambiguo');
      names.add(name);
    }
  }
}

export async function importSqlMenu(
  db: SqlDatabase,
  source: MenuImportSource = ritualPdfMenu,
  apply = false,
) {
  validateSqlMenu(source);
  return db.transaction(async (connection) => {
    // Serialize importers on an existing singleton row. Dry-run only reads.
    if (apply)
      await connection.query(
        "SELECT name FROM app_locks WHERE name='admin-policy' FOR UPDATE",
      );
    const categories = await connection.query<Identity>(
      'SELECT id,name,slug FROM categories',
    );
    const products = await connection.query<Identity>(
      'SELECT id,name,slug FROM products',
    );
    const plan = [
      ...source.categories.map((entry) => ({
        collection: 'categories',
        source: entry,
        matches: matches(entry, categories),
      })),
      ...source.products.map((entry) => ({
        collection: 'products',
        source: entry,
        matches: matches(entry, products),
      })),
    ];
    const used = new Set<string>();
    for (const entry of plan) {
      if (
        entry.matches.length > 1 ||
        (entry.matches.length &&
          used.has(`${entry.collection}:${entry.matches[0].id}`))
      )
        throw new Error('Hay coincidencias ambiguas; no se insertó nada');
      if (entry.matches.length)
        used.add(`${entry.collection}:${entry.matches[0].id}`);
    }
    const inserted = { categories: 0, products: 0 };
    const report = plan.map((entry) => ({
      collection: entry.collection,
      slug: entry.source.slug,
      action: entry.matches.length ? 'conservar' : 'insertar',
    }));
    if (!apply) return { report, inserted };
    const [categoryOrder] = await connection.query<{ value: bigint | null }>(
      'SELECT MAX(sortOrder) AS value FROM categories',
    );
    const [productOrder] = await connection.query<{ value: bigint | null }>(
      'SELECT MAX(sortOrder) AS value FROM products',
    );
    let catOrder = Number(categoryOrder.value ?? 0);
    let prodOrder = Number(productOrder.value ?? 0);
    if (
      !Number.isSafeInteger(catOrder + source.categories.length) ||
      !Number.isSafeInteger(prodOrder + source.products.length)
    )
      throw new Error('Orden fuera de rango');
    const ids = new Map<string, string>();
    for (const category of source.categories) {
      const existing = matches(category, categories)[0];
      const id = existing?.id ?? newId();
      ids.set(category.slug, id);
      if (!existing) {
        await insertRow(connection, 'categories', {
          id,
          name: category.name,
          slug: category.slug,
          isActive: true,
          sortOrder: ++catOrder,
        });
        inserted.categories++;
      }
    }
    for (const product of source.products) {
      if (matches(product, products).length) continue;
      const productId = newId();
      await insertRow(connection, 'products', {
        id: productId,
        name: product.name,
        slug: product.slug,
        description: product.description,
        categoryId: ids.get(product.categorySlug),
        menuGroup: menuGroupForCategorySlug(product.categorySlug),
        pricingType: 'fixed',
        price: product.price,
        isVisible: true,
        isAvailable: true,
        isArchived: false,
        sortOrder: ++prodOrder,
      });
      await connection.execute(
        'INSERT IGNORE INTO product_categories(productId,categoryId,sortOrder) VALUES (?,?,0)',
        [productId, ids.get(product.categorySlug)],
      );
      inserted.products++;
    }
    await ensureDefaultSyrupsSeeded(connection);
    return { report, inserted };
  });
}
