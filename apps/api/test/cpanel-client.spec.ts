afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('Frontend base path', () => {
  it.each(['/', '/app/'])(
    'routes public API requests under %s',
    async (base) => {
      vi.stubEnv('BASE_URL', base);
      const fetch = vi.fn(
        async (url: string) =>
          new Response(
            JSON.stringify(
              url.includes('/products')
                ? {
                    data: [],
                    meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
                  }
                : { data: [] },
            ),
            { status: 200 },
          ),
      );
      vi.stubGlobal('fetch', fetch);
      const { fetchPublicMenu } =
        await import('../../web/src/features/menu/api/publicMenuApi');
      await fetchPublicMenu(new AbortController().signal);
      expect(fetch.mock.calls.map(([url]) => url).sort()).toEqual(
        [
          `${base}api/v1/menu/categories`,
          `${base}api/v1/menu/groups`,
          `${base}api/v1/menu/products?page=1&limit=50`,
        ].sort(),
      );
    },
  );
});
