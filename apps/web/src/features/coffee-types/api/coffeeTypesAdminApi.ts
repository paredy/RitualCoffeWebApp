import { getCsrfToken } from "../../auth/api/authApi";
import { API_BASE } from '../../../shared/api/config';
import {
  isCoffeeType,
  type CoffeeType,
  type CoffeeTypeInput,
} from "../types/coffeeType";

const BASE = `${API_BASE}/barista/coffee-types`;

async function request(path: string, options: RequestInit): Promise<unknown> {
  const headers = new Headers(options.headers);
  if (options.method && options.method !== "GET") {
    const token = getCsrfToken();
    if (!token)
      throw new Error("No se pudo validar tu sesión. Vuelve a iniciar sesión.");
    headers.set("Content-Type", "application/json");
    headers.set("X-CSRF-Token", token);
  }
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401)
      throw new Error("Tu sesión ha vencido. Vuelve a iniciar sesión.");
    const message =
      typeof body === "object" && body !== null && "message" in body
        ? body.message
        : undefined;
    if (typeof message === "string") throw new Error(message);
    if (
      Array.isArray(message) &&
      message.every((item: unknown) => typeof item === "string")
    )
      throw new Error(message.join(". "));
    throw new Error("No se pudo completar la operación. Inténtalo de nuevo.");
  }
  return body;
}

function record(body: unknown): CoffeeType {
  if (
    typeof body !== "object" ||
    body === null ||
    !("data" in body) ||
    !isCoffeeType(body.data)
  ) {
    throw new Error(
      "La respuesta del servidor no tiene el formato esperado. Actualiza el listado antes de continuar.",
    );
  }
  return body.data;
}

export async function listCoffeeTypes(
  signal: AbortSignal,
): Promise<CoffeeType[]> {
  const body = await request("", { method: "GET", signal });
  if (
    typeof body !== "object" ||
    body === null ||
    !("data" in body) ||
    !Array.isArray(body.data) ||
    !body.data.every(isCoffeeType)
  ) {
    throw new Error("No se pudo interpretar el listado de tipos de café.");
  }
  return body.data;
}

export async function createCoffeeType(
  input: CoffeeTypeInput,
): Promise<CoffeeType> {
  return record(
    await request("", { method: "POST", body: JSON.stringify(input) }),
  );
}

export async function updateCoffeeType(
  id: string,
  input: CoffeeTypeInput,
): Promise<CoffeeType> {
  return record(
    await request(`/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  );
}

export async function publishCoffeeType(
  id: string,
  isPublished: boolean,
): Promise<CoffeeType> {
  return record(
    await request(`/${encodeURIComponent(id)}/publication`, {
      method: "PATCH",
      body: JSON.stringify({ isPublished }),
    }),
  );
}

export async function deleteCoffeeType(id: string): Promise<void> {
  const body = await request(`/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body: "{}",
  });
  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true
  ) {
    throw new Error(
      "El servidor no confirmó la eliminación. Actualiza el listado antes de continuar.",
    );
  }
}
