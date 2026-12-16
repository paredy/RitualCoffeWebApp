import { API_BASE } from '../../../shared/api/config';

export type UserRole = 'admin' | 'barista';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

interface AuthResponsePayload {
  data: AuthUser;
  csrfToken: string;
}

let csrfTokenInMemory: string | undefined;

export function getCsrfToken(): string | undefined {
  return csrfTokenInMemory;
}

export function clearCsrfToken(): void {
  csrfTokenInMemory = undefined;
}

export async function loginRequest(username: string, password: string): Promise<AuthUser> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const body = (await response.json().catch(() => null)) as
    | (AuthResponsePayload & { message?: string | string[] })
    | null;

  if (!response.ok) {
    const rawMessage = body?.message;
    const msg = Array.isArray(rawMessage)
      ? rawMessage.join('. ')
      : rawMessage ||
        (response.status === 429
          ? 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
          : 'Credenciales inválidas');
    throw new Error(msg);
  }

  if (!body?.data || !body?.csrfToken) {
    throw new Error('Respuesta de autenticación inválida');
  }

  csrfTokenInMemory = body.csrfToken;
  return body.data;
}

export async function restoreSessionRequest(): Promise<AuthUser | null> {
  const response = await fetch(`${API_BASE}/auth/me`, {
    credentials: 'include',
  });

  if (response.status === 401) {
    csrfTokenInMemory = undefined;
    return null;
  }

  if (!response.ok) {
    throw new Error('No se pudo consultar la sesión actual');
  }

  const body = (await response.json()) as AuthResponsePayload;
  csrfTokenInMemory = body.csrfToken;
  return body.data;
}

export async function logoutRequest(): Promise<void> {
  const headers: Record<string, string> = {};
  if (csrfTokenInMemory) {
    headers['X-CSRF-Token'] = csrfTokenInMemory;
  }

  const response = await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers,
  });

  csrfTokenInMemory = undefined;

  if (!response.ok && response.status !== 401) {
    throw new Error('No se pudo cerrar la sesión');
  }
}
