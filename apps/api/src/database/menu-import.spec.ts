import { Types } from 'mongoose';
import { ritualPdfMenu } from './menu-ritual-pdf.data.js';
import {
  buildMenuImportPlan,
  localMenuConnection,
  normalizeMenuName,
  parseMenuImportArgs,
  validateMenuSource,
} from './menu-import.js';

describe('Menu PDF import', () => {
  it('validates all 41 products with application schemas without a connection', async () => {
    await expect(validateMenuSource(ritualPdfMenu)).resolves.toBeUndefined();
    expect(ritualPdfMenu.categories).toHaveLength(4);
    expect(ritualPdfMenu.products).toHaveLength(41);
    expect(
      ritualPdfMenu.categories.map(
        (category) =>
          ritualPdfMenu.products.filter(
            (product) => product.categorySlug === category.slug,
          ).length,
      ),
    ).toEqual([14, 9, 7, 11]);
    expect(ritualPdfMenu.unassignedExtras).toHaveLength(17);
    expect(
      ritualPdfMenu.unassignedExtras.every((extra) => extra.price === '0.75'),
    ).toBe(true);
    expect(
      ritualPdfMenu.products.find(
        (product) => product.slug === 'americano-6-oz',
      )?.price,
    ).toBe('1.75');
    expect(
      ritualPdfMenu.products.find((product) => product.slug === 'chemex-500-ml')
        ?.price,
    ).toBe('5.00');
  });

  it.each(['1.234', '-1.00', '1', 'NaN', '01.50'])(
    'rejects invalid exact prices: %s',
    async (price) => {
      const source = structuredClone(ritualPdfMenu);
      source.products[0].price = price;
      await expect(validateMenuSource(source)).rejects.toThrow();
    },
  );

  it('rejects duplicate aliases and unknown categories before any connection', async () => {
    const source = structuredClone(ritualPdfMenu);
    source.products[1].aliasSlugs = [source.products[0].slug];
    await expect(validateMenuSource(source)).rejects.toThrow();
    const other = structuredClone(ritualPdfMenu);
    other.products[0].categorySlug = 'missing';
    await expect(validateMenuSource(other)).rejects.toThrow();
  });

  it('defaults to dry run and requires one explicit supported flag', () => {
    expect(parseMenuImportArgs([])).toBe('dry-run');
    expect(parseMenuImportArgs(['--', '--apply'])).toBe('apply');
    expect(parseMenuImportArgs(['--validate'])).toBe('validate');
    expect(parseMenuImportArgs(['--help'])).toBe('help');
    expect(() => parseMenuImportArgs(['--apply', '--dry-run'])).toThrow();
    expect(() => parseMenuImportArgs(['--force'])).toThrow();
  });

  const env = {
    NODE_ENV: 'development',
    MONGO_HOST: '127.0.0.1',
    MONGO_PORT: '27017',
    MONGO_DATABASE: 'ritual_coffee',
    MONGO_USER: 'sample@user',
    MONGO_PASSWORD: 'sample:password',
  };
  it('encodes credentials and only allows the intended local database', () => {
    expect(localMenuConnection(env).uri).toContain(
      'sample%40user:sample%3Apassword@',
    );
    for (const override of [
      { NODE_ENV: 'production' },
      { MONGO_HOST: 'remote.example' },
      { MONGO_DATABASE: 'other' },
      { MONGO_PORT: '0' },
      { MONGO_PORT: '65536' },
      { MONGO_PASSWORD: '' },
    ]) {
      expect(() => localMenuConnection({ ...env, ...override })).toThrow();
    }
  });

  it('recognizes legacy aliases and accent differences without changing existing prices', () => {
    const product = ritualPdfMenu.products.find(
      (entry) => entry.slug === 'cold-brew',
    )!;
    const existing = {
      _id: new Types.ObjectId(),
      name: 'A custom name',
      slug: 'cold-brew-ritual-30-horas',
      categoryId: new Types.ObjectId(),
      price: Types.Decimal128.fromString('9.99'),
      sortOrder: 0,
    };
    const plan = buildMenuImportPlan(ritualPdfMenu, [], [existing]);
    expect(
      plan.products.find((entry) => entry.source === product)?.action,
    ).toBe('skip');
    expect(existing.price.toString()).toBe('9.99');
    expect(normalizeMenuName(' Café   IRLANDÉS ')).toBe('cafe irlandes');
    const ambiguous = buildMenuImportPlan(
      ritualPdfMenu,
      [],
      [
        existing,
        {
          ...existing,
          _id: new Types.ObjectId(),
          name: 'Cold Brew',
          slug: 'custom-cold-brew',
        },
      ],
    );
    expect(
      ambiguous.products.find((entry) => entry.source === product)?.action,
    ).toBe('conflict');
  });

  it('blocks a single existing document that matches two different source products', () => {
    const first = ritualPdfMenu.products[0];
    const second = ritualPdfMenu.products[1];
    const row = {
      _id: new Types.ObjectId(),
      name: second.name,
      slug: first.slug,
      categoryId: new Types.ObjectId(),
      price: Types.Decimal128.fromString('1.00'),
      sortOrder: 0,
    };
    const plan = buildMenuImportPlan(ritualPdfMenu, [], [row]);
    expect(plan.products.slice(0, 2).map((entry) => entry.action)).toEqual([
      'conflict',
      'conflict',
    ]);
  });
});
