import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { createConnection, type Connection } from 'mongoose';
import {
  Category,
  CategorySchema,
} from '../src/categories/schemas/category.schema.js';
import {
  Product,
  ProductSchema,
} from '../src/products/schemas/product.schema.js';
import {
  importMenu,
  type MenuModels,
  type MenuImportSource,
} from '../src/database/menu-import.js';
import { ritualPdfMenu } from '../src/database/menu-ritual-pdf.data.js';
import { testMongoUri } from './mongo-test-connection.js';

describe('Menu import in isolated MongoDB', () => {
  let connection: Connection;
  let models: MenuModels;
  const slugs = new Set<string>();
  function fixture(): MenuImportSource {
    const prefix = randomUUID();
    const slug = (value: string) => {
      const result = `${prefix}-${value}`;
      slugs.add(result);
      return result;
    };
    const name = (value: string) => `${prefix} ${value}`;
    return {
      ...ritualPdfMenu,
      categories: ritualPdfMenu.categories.map((entry) => ({
        ...entry,
        name: name(entry.name),
        slug: slug(entry.slug),
      })),
      products: ritualPdfMenu.products.map((entry) => ({
        ...entry,
        name: name(entry.name),
        slug: slug(entry.slug),
        categorySlug: slug(entry.categorySlug),
        aliasSlugs: entry.aliasSlugs?.map(slug),
        aliasNames: entry.aliasNames?.map(name),
      })),
    };
  }
  beforeAll(async () => {
    connection = createConnection(testMongoUri(), {
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 5000,
    });
    await connection.asPromise();
    models = {
      categories: connection.model(Category.name, CategorySchema),
      products: connection.model(Product.name, ProductSchema),
    };
    for (const model of [models.categories, models.products]) {
      await model.createCollection();
      await model.createIndexes();
    }
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    if (models) {
      await models.products.deleteMany({ slug: { $in: [...slugs] } });
      await models.categories.deleteMany({ slug: { $in: [...slugs] } });
    }
  });
  afterAll(async () => {
    await connection?.close();
  });

  it('simulates without writes, applies all records once, and preserves decimal prices and references', async () => {
    const source = fixture();
    const filter = {
      slug: { $in: source.products.map((entry) => entry.slug) },
    };
    const dry = await importMenu(models, source);
    expect(dry.insertedProducts).toEqual([]);
    expect(await models.products.countDocuments(filter)).toBe(0);
    expect(
      await models.categories.countDocuments({
        slug: { $in: source.categories.map((entry) => entry.slug) },
      }),
    ).toBe(0);
    const first = await importMenu(models, source, { apply: true });
    expect(first.insertedCategories).toHaveLength(4);
    expect(first.insertedProducts).toHaveLength(41);
    const rows = await models.products.find(filter).lean();
    for (const entry of source.products) {
      const row = rows.find((value) => value.slug === entry.slug)!;
      expect(row.price?.toString()).toBe(entry.price);
      expect(row.isVisible && row.isAvailable && !row.isArchived).toBe(true);
      expect(row.extras).toEqual([]);
      expect(row.variants).toEqual([]);
      expect(row.imageUrl).toBeNull();
      expect(
        await models.categories.exists({
          _id: row.categoryId,
          slug: entry.categorySlug,
        }),
      ).toBeTruthy();
    }
    const before = JSON.stringify(rows);
    const second = await importMenu(models, source, { apply: true });
    expect(second.insertedProducts).toEqual([]);
    expect(second.insertedCategories).toEqual([]);
    expect(JSON.stringify(await models.products.find(filter).lean())).toBe(
      before,
    );
  });

  it('reuses inactive categories and preserves an unavailable legacy product including timestamps', async () => {
    const source = fixture();
    const category = await models.categories.create({
      ...source.categories[0],
      isActive: false,
    });
    const item = source.products.find((entry) => entry.aliasSlugs?.length)!;
    const existing = await models.products.create({
      name: `${randomUUID()} Custom`,
      slug: item.aliasSlugs![0],
      categoryId: category._id,
      pricingType: 'fixed',
      price: '9.99',
      isVisible: false,
      isAvailable: false,
      isArchived: true,
      imageUrl: 'https://example.com/custom.jpg',
      sortOrder: 100,
    });
    const before = JSON.stringify(
      await models.products.findById(existing._id).lean(),
    );
    const result = await importMenu(models, source, { apply: true });
    expect(result.insertedCategories).toHaveLength(3);
    expect(result.insertedProducts).toHaveLength(40);
    expect(
      JSON.stringify(await models.products.findById(existing._id).lean()),
    ).toBe(before);
    expect((await models.categories.findById(category._id))?.isActive).toBe(
      false,
    );
    expect(await models.products.exists({ slug: item.slug })).toBeNull();
  });

  it('blocks ambiguous matches before creating any category', async () => {
    const source = fixture();
    const category = await models.categories.create(source.categories[0]);
    for (const item of source.products.slice(0, 2)) {
      await models.products.create({
        name: source.products[0].name,
        slug: item.slug,
        categoryId: category._id,
        pricingType: 'fixed',
        price: '1.00',
      });
    }
    await expect(importMenu(models, source, { apply: true })).rejects.toThrow(
      'ambiguas',
    );
    expect(
      await models.categories.countDocuments({
        slug: { $in: source.categories.map((entry) => entry.slug) },
      }),
    ).toBe(1);
    expect(
      await models.products.countDocuments({
        slug: { $in: source.products.map((entry) => entry.slug) },
      }),
    ).toBe(2);
  });

  it('requires the unique slug index before any insertion', async () => {
    const source = fixture();
    vi.spyOn(models.products.collection, 'indexes').mockResolvedValue([]);
    await expect(importMenu(models, source, { apply: true })).rejects.toThrow(
      'db:prepare',
    );
    expect(
      await models.categories.countDocuments({
        slug: { $in: source.categories.map((entry) => entry.slug) },
      }),
    ).toBe(0);
  });

  it('keeps unique slugs and valid category references during concurrent imports', async () => {
    const source = fixture();
    await Promise.all([
      importMenu(models, source, { apply: true }),
      importMenu(models, source, { apply: true }),
    ]);
    expect(
      await models.categories.countDocuments({
        slug: { $in: source.categories.map((entry) => entry.slug) },
      }),
    ).toBe(4);
    expect(
      await models.products.countDocuments({
        slug: { $in: source.products.map((entry) => entry.slug) },
      }),
    ).toBe(41);
    for (const entry of source.products) {
      const row = await models.products.findOne({ slug: entry.slug }).lean();
      expect(
        await models.categories.exists({
          _id: row!.categoryId,
          slug: entry.categorySlug,
        }),
      ).toBeTruthy();
    }
  });

  it('recovers from partial insertion by rerunning without duplicates', async () => {
    const source = fixture();
    let inserted = 0;
    await expect(
      importMenu(models, source, {
        apply: true,
        onInserted: (collection) => {
          if (collection === 'products' && ++inserted === 2)
            throw new Error('Simulated interruption');
        },
      }),
    ).rejects.toThrow('Simulated interruption');
    const result = await importMenu(models, source, { apply: true });
    expect(result.insertedCategories).toHaveLength(0);
    expect(result.insertedProducts).toHaveLength(39);
    expect(
      await models.products.countDocuments({
        slug: { $in: source.products.map((entry) => entry.slug) },
      }),
    ).toBe(41);
  });
});
