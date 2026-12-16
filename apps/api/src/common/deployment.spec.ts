import fastify from 'fastify';
import { apiMountPath, mountedApiUrl } from './deployment.js';

describe('cPanel API mount', () => {
  it('preserves local URLs and validates mount configuration', () => {
    expect(apiMountPath(undefined)).toBe('');
    expect(apiMountPath('/')).toBe('');
    expect(apiMountPath('/app/api')).toBe('/app/api');
    for (const value of [
      'app/api',
      '/app/api/',
      '//app',
      '/app/../api',
      '/app?x=1',
    ])
      expect(() => apiMountPath(value)).toThrow();
    expect(mountedApiUrl('/api/v1/menu/products?page=2', '')).toBe(
      '/api/v1/menu/products?page=2',
    );
  });

  it.each([
    '/app/api/v1/menu/products?page=2',
    '/v1/menu/products?page=2',
    '/api/v1/menu/products?page=2',
  ])('serves the same Fastify route with query parameters: %s', async (url) => {
    const server = fastify({
      rewriteUrl: (request) => mountedApiUrl(request.url ?? '/', '/app/api'),
    });
    server.get('/api/v1/menu/products', (request) => ({
      query: request.query,
    }));
    try {
      const response = await server.inject({ method: 'GET', url });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ query: { page: '2' } });
    } finally {
      await server.close();
    }
  });

  it('does not mistake another path for the mount', () => {
    expect(mountedApiUrl('/app/apix/v1', '/app/api')).not.toBe('/api/v1');
  });
});
