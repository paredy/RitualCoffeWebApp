import type { PublicCategoryResponseDto } from '../src/categories/dto/public-category-response.dto.js';
import type { PublicProductResponseDto } from '../src/products/dto/public-product-response.dto.js';

type Menu = {
  categories: PublicCategoryResponseDto[];
  products: PublicProductResponseDto[];
};
let client: { fetchPublicMenu(signal: AbortSignal): Promise<Menu> };
let presentation: {
  formatMenuMoney(value: string): string;
  productPriceLabel(product: PublicProductResponseDto): string;
  menuCategories(
    categories: PublicCategoryResponseDto[],
    products: PublicProductResponseDto[],
  ): PublicCategoryResponseDto[];
};
const category = {
  id: 'cat-real',
  slug: 'categoria-nueva',
  name: 'Categoría nueva',
  description: '',
  imageUrl: null,
};
const fixed: PublicProductResponseDto = {
  id: 'product-real',
  name: 'Producto real',
  slug: 'producto-real',
  description: 'Descripción',
  category,
  pricingType: 'fixed',
  price: '3.50',
  currency: 'USD',
  imageUrl: null,
  isAvailable: true,
  variants: [],
  extras: [],
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const page = (data: unknown[], number = 1, total = data.length) => ({
  data,
  meta: { page: number, limit: 50, total, totalPages: Math.ceil(total / 50) },
});

beforeAll(async () => {
  [client, presentation] = await Promise.all([
    vi.importActual<typeof client>(
      '../../web/src/features/menu/api/publicMenuApi',
    ),
    vi.importActual<typeof presentation>(
      '../../web/src/features/menu/utils/publicMenuPresentation',
    ),
  ]);
});
afterEach(() => vi.unstubAllGlobals());

function transport(
  productResponse: unknown = page([fixed]),
  categoryResponse: unknown = { data: [category] },
) {
  const fetch = vi.fn(async (url: string, options: RequestInit) => {
    expect(options.credentials).toBe('omit');
    expect(options.cache).toBe('no-store');
    expect(options.signal).toBeInstanceOf(AbortSignal);
    return json(
      url.includes('/categories') ? categoryResponse : productResponse,
    );
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('Cliente del menú público', () => {
  it('admite categorías y productos vacíos sin activar datos de ejemplo', async () => {
    transport(page([]), { data: [] });
    await expect(
      client.fetchPublicMenu(new AbortController().signal),
    ).resolves.toEqual({ categories: [], products: [] });
  });

  it('conserva categorías nuevas y todas las páginas; evita duplicados por cambios concurrentes', async () => {
    const items = Array.from({ length: 51 }, (_, index) => ({
      ...fixed,
      id: `p-${index}`,
    }));
    const fetch = vi.fn(async (url: string) => {
      if (url.includes('/categories'))
        return json({
          data: [
            { ...category, slug: 'todos' },
            { ...category, id: 'other', slug: 'otra' },
          ],
        });
      return json(
        url.includes('page=1&')
          ? page(items.slice(0, 50), 1, 51)
          : page([items[0], items[50]], 2, 51),
      );
    });
    vi.stubGlobal('fetch', fetch);
    const menu = await client.fetchPublicMenu(new AbortController().signal);
    expect(menu.products.map((product) => product.id)).toEqual(
      items.map((product) => product.id),
    );
    expect(menu.categories.map((item) => item.slug)).toEqual(['todos', 'otra']);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('rechaza un fallo en una página posterior en vez de devolver un catálogo parcial', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.includes('/categories')
          ? json({ data: [category] })
          : url.includes('page=1&')
            ? json(page([fixed], 1, 51))
            : new Response('', { status: 503 }),
      ),
    );
    await expect(
      client.fetchPublicMenu(new AbortController().signal),
    ).rejects.toThrow('cargar el menú');
  });

  it.each([
    { price: 3.5 },
    { price: '3.5' },
    { price: '-1.00' },
    { currency: 'EUR' },
    { category: null },
    { variants: null },
    { extras: null },
    { isAvailable: false },
    { pricingType: 'variant', price: null, variants: [] },
  ])('rechaza productos inválidos: %j', async (extra) => {
    transport(page([{ ...fixed, ...extra }]));
    await expect(
      client.fetchPublicMenu(new AbortController().signal),
    ).rejects.toThrow('productos');
  });

  it('no convierte precio por variantes a cero y conserva extras reales', async () => {
    const variant = {
      ...fixed,
      pricingType: 'variant',
      price: null,
      variants: [
        { code: 'large', name: 'Grande', price: '4.50', isAvailable: true },
        { code: 'small', name: 'Pequeño', price: '2.50', isAvailable: true },
      ],
      extras: [
        {
          code: 'milk',
          name: 'Leche',
          price: '0.75',
          isAvailable: true,
          maxQuantity: 1,
        },
      ],
    };
    transport(page([variant]));
    const menu = await client.fetchPublicMenu(new AbortController().signal);
    expect(presentation.productPriceLabel(menu.products[0])).toBe(
      'Desde $2.50',
    );
    expect(menu.products[0].extras).toEqual(variant.extras);
  });

  it.each([
    { page: 2 },
    { limit: 500 },
    { totalPages: -1 },
    { total: '1' },
    { totalPages: 2 },
  ])('rechaza metadatos inválidos: %j', async (meta) => {
    const valid = page([fixed]);
    transport({ ...valid, meta: { ...valid.meta, ...meta } });
    await expect(
      client.fetchPublicMenu(new AbortController().signal),
    ).rejects.toThrow('paginación');
  });

  it('rechaza categorías inválidas', async () => {
    transport(page([fixed]), { data: [{ ...category, name: null }] });
    await expect(
      client.fetchPublicMenu(new AbortController().signal),
    ).rejects.toThrow('categorías');
  });

  it('rechaza JSON inválido', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('invalid JSON')),
    );
    await expect(
      client.fetchPublicMenu(new AbortController().signal),
    ).rejects.toThrow();
  });

  it('propaga la cancelación a ambas consultas públicas', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, options: RequestInit) =>
          new Promise<Response>((_resolve, reject) =>
            options.signal!.addEventListener(
              'abort',
              () => reject(new DOMException('Aborted', 'AbortError')),
              { once: true },
            ),
          ),
      ),
    );
    const controller = new AbortController();
    const pending = client.fetchPublicMenu(controller.signal);
    controller.abort();
    await expect(pending).rejects.toHaveProperty('name', 'AbortError');
  });

  it('formatea importes grandes y cero sin conversión a Number', () => {
    expect(presentation.formatMenuMoney('9007199254740993.01')).toBe(
      '$9,007,199,254,740,993.01',
    );
    expect(presentation.formatMenuMoney('0.00')).toBe('$0.00');
    expect(presentation.productPriceLabel(fixed)).toBe('$3.50');
    expect(() => presentation.formatMenuMoney('bad')).toThrow();
  });

  it('no oculta productos de categorías recién añadidas entre las dos consultas', () => {
    const result = presentation.menuCategories([], [fixed]);
    expect(result).toEqual([category]);
    expect(presentation.menuCategories([category], [fixed])).toHaveLength(1);
  });
});
