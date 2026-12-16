export function apiMountPath(value: string | undefined): string {
  if (!value || value === '/') return '';
  if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(value)) {
    throw new Error(
      'API_MOUNT_PATH debe ser una ruta como /app/api, sin barra final',
    );
  }
  return value;
}

// Passenger installations can forward either the full URL or a URL with the
// application mount removed. Both map to the existing internal /api/v1 routes.
export function mountedApiUrl(url: string, mount: string): string {
  if (!mount) return url;
  const path = url.split('?', 1)[0];
  if (path === mount || path.startsWith(`${mount}/`)) {
    return `/api${url.slice(mount.length) || '/'}`;
  }
  if (path === '/api' || path.startsWith('/api/')) return url;
  return `/api${url}`;
}
