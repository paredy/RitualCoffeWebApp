import { getCsrfToken } from '../../auth/api/authApi';
import { API_BASE } from '../../../shared/api/config';

export interface SyrupItem {
  id: string;
  name: string;
  price: string;
  isAvailable: boolean;
  sortOrder: number;
}

export interface PublicSyrupsResponse {
  price: string;
  flavors: SyrupItem[];
}

function baristaWriteHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  return headers;
}

async function parseError(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as
    | { message?: string | string[] }
    | null;
  if (!body?.message) return fallback;
  return Array.isArray(body.message) ? body.message.join('. ') : body.message;
}

export async function fetchPublicSyrups(): Promise<PublicSyrupsResponse> {
  const response = await fetch(`${API_BASE}/menu/syrups`, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('No se pudieron cargar los jarabes');
  }
  const json = (await response.json()) as { data: PublicSyrupsResponse };
  return json.data;
}

export async function fetchBaristaSyrups(): Promise<SyrupItem[]> {
  const response = await fetch(`${API_BASE}/barista/syrups`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'No se pudieron cargar los jarabes'));
  }
  const json = (await response.json()) as { data: SyrupItem[] };
  return json.data;
}

export async function createSyrup(input: {
  name: string;
  price: number;
  isAvailable?: boolean;
}): Promise<SyrupItem> {
  const response = await fetch(`${API_BASE}/barista/syrups`, {
    method: 'POST',
    credentials: 'include',
    headers: baristaWriteHeaders(true),
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'No se pudo crear el jarabe'));
  }
  const json = (await response.json()) as { data: SyrupItem };
  return json.data;
}

export async function updateSyrup(
  id: string,
  input: { name?: string; price?: number; isAvailable?: boolean },
): Promise<SyrupItem> {
  const response = await fetch(`${API_BASE}/barista/syrups/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: baristaWriteHeaders(true),
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'No se pudo actualizar el jarabe'));
  }
  const json = (await response.json()) as { data: SyrupItem };
  return json.data;
}

export async function updateAllSyrupsPrice(price: number): Promise<SyrupItem[]> {
  const response = await fetch(`${API_BASE}/barista/syrups/price`, {
    method: 'PATCH',
    credentials: 'include',
    headers: baristaWriteHeaders(true),
    body: JSON.stringify({ price }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'No se pudo actualizar el precio general'));
  }
  const json = (await response.json()) as { data: SyrupItem[] };
  return json.data;
}

export async function deleteSyrup(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/barista/syrups/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: baristaWriteHeaders(false),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'No se pudo eliminar el jarabe'));
  }
}
