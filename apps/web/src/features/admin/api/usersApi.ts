import { getCsrfToken, type UserRole } from '../../auth/api/authApi';
import { API_BASE as ROOT_API_BASE } from '../../../shared/api/config';

export interface StaffUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface CreateStaffUserInput {
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
}

const API_BASE = `${ROOT_API_BASE}/admin/users`;

function adminWriteHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  return headers;
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as
    | { message?: string | string[] }
    | null;
  if (!body?.message) return fallback;
  return Array.isArray(body.message) ? body.message.join('. ') : body.message;
}

export async function fetchStaffUsers(): Promise<StaffUser[]> {
  const response = await fetch(API_BASE, {
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo cargar el personal'));
  }
  const body = (await response.json()) as { data: StaffUser[] };
  return body.data;
}

export async function createStaffUser(input: CreateStaffUserInput): Promise<StaffUser> {
  const response = await fetch(API_BASE, {
    method: 'POST',
    credentials: 'include',
    headers: adminWriteHeaders(),
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo crear el usuario'));
  }
  const body = (await response.json()) as { data: StaffUser };
  return body.data;
}

export async function updateStaffUserRole(id: string, role: UserRole): Promise<StaffUser> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    credentials: 'include',
    headers: adminWriteHeaders(),
    body: JSON.stringify({ role }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo actualizar el rol'));
  }
  const body = (await response.json()) as { data: StaffUser };
  return body.data;
}

export async function updateStaffUserStatus(id: string, isActive: boolean): Promise<StaffUser> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: adminWriteHeaders(),
    body: JSON.stringify({ isActive }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo actualizar el estado'));
  }
  const body = (await response.json()) as { data: StaffUser };
  return body.data;
}

export async function updateStaffUserCredentials(
  id: string,
  input: { username?: string; password?: string },
): Promise<StaffUser> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: adminWriteHeaders(),
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo actualizar el usuario'));
  }
  const body = (await response.json()) as { data: StaffUser };
  return body.data;
}
