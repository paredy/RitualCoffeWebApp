import { API_BASE } from '../../../shared/api/config';
import {
  isCoffeeType,
  type CoffeeType,
} from "../../coffee-types/types/coffeeType";
export type { CoffeeType } from "../../coffee-types/types/coffeeType";

export async function fetchCoffeeTypes(
  signal: AbortSignal,
): Promise<CoffeeType[]> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/coffee-types`, {
      signal,
      cache: "no-store",
      credentials: "omit",
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error(
      "No pudimos conectar para cargar nuestros cafés. Inténtalo de nuevo.",
      { cause: error },
    );
  }
  if (!response.ok) {
    throw new Error(
      "No pudimos cargar nuestros cafés. Inténtalo de nuevo en unos momentos.",
    );
  }
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body !== "object" ||
    body === null ||
    !("data" in body) ||
    !Array.isArray(body.data) ||
    !body.data.every((entry) => isCoffeeType(entry) && entry.isPublished)
  ) {
    throw new Error(
      "No pudimos interpretar la información de nuestros cafés. Inténtalo de nuevo.",
    );
  }
  // Preserve the server's publication filter and sortOrder/id ordering, including an empty list.
  return body.data;
}
