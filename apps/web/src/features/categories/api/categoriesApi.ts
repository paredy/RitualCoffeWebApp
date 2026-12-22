import { getCsrfToken } from '../../auth/api/authApi';
import { API_BASE } from '../../../shared/api/config';

export interface BaristaCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

type CategoryInput = Partial<Omit<BaristaCategory, 'id'>> & Pick<BaristaCategory, 'name' | 'slug'>;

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

export async function fetchBaristaCategories(): Promise<BaristaCategory[]> {
  return request<BaristaCategory[]>('/barista/categories');
}

export async function createCategory(input: CategoryInput): Promise<BaristaCategory> {
  return request<BaristaCategory>('/barista/categories', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateCategory(id: string, input: Partial<CategoryInput>): Promise<BaristaCategory> {
  return request<BaristaCategory>(`/barista/categories/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function toggleCategoryActive(id: string): Promise<BaristaCategory> {
  return request<BaristaCategory>(`/barista/categories/${encodeURIComponent(id)}/toggle-active`, { method: 'PATCH' });
}

export async function deleteCategory(id: string): Promise<void> {
  await request<{ success: boolean }>(`/barista/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
