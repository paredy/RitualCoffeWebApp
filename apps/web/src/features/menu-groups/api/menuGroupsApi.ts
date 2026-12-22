import { getCsrfToken } from '../../auth/api/authApi';
import { API_BASE } from '../../../shared/api/config';
import type { MenuGroupInfo } from '../../menu/types/menu';

export interface BaristaMenuGroup extends MenuGroupInfo {
  productCount: number;
}

export type MenuGroupInput = Pick<MenuGroupInfo, 'name' | 'description' | 'sortOrder'>;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  const csrfToken = getCsrfToken();
  if (csrfToken && init.method && init.method !== 'GET') headers.set('X-CSRF-Token', csrfToken);
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  const body = await response.json().catch(() => null) as { data?: T; message?: string | string[] } | null;
  if (!response.ok) {
    throw new Error(Array.isArray(body?.message) ? body.message.join('. ') : body?.message || `Error ${response.status}`);
  }
  return body?.data as T;
}

/** Groups in display order, with how many active products each one holds. */
export async function fetchBaristaMenuGroups(): Promise<BaristaMenuGroup[]> {
  return request<BaristaMenuGroup[]>('/barista/menu-groups');
}

export async function updateMenuGroup(id: string, input: MenuGroupInput): Promise<MenuGroupInfo> {
  return request<MenuGroupInfo>(`/barista/menu-groups/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}
