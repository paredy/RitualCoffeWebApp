import { useState, useEffect, useCallback } from 'react';
import type { MenuCategory, MenuGroup, Product } from '../types/menu';
import { getCsrfToken } from '../../auth/api/authApi';
import { API_BASE } from '../../../shared/api/config';

function baristaWriteHeaders(includeJsonContentType = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  return headers;
}

export interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ApiProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: ApiCategory;
  categories?: ApiCategory[];
  menuGroup: MenuGroup;
  pricingType: 'fixed' | 'variant';
  price: string | null;
  currency: 'USD';
  imageUrl: string | null;
  isAvailable: boolean;
  origin?: string | null;
  roastLevel?: string | null;
  tastingNotes?: string[];
  extractionMethod?: string | null;
  temperature?: string | null;
  allergens?: string[];
  isSpecialty?: boolean;
}

export interface ApiProductListResponse {
  data: ApiProduct[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function mapApiProductToProduct(apiProd: ApiProduct): Product {
  const categorySlug = apiProd.category?.slug as MenuCategory;
  const parsedPrice = apiProd.price ? parseFloat(apiProd.price) : 0;

  return {
    id: apiProd.id || apiProd.slug,
    name: apiProd.name,
    category: categorySlug || 'espresso',
    menuGroup: apiProd.menuGroup,
    categoryIds: (apiProd.categories?.length ? apiProd.categories : [apiProd.category]).map((category) => category.id),
    categories: apiProd.categories?.length ? apiProd.categories : [apiProd.category],
    price: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
    description: apiProd.description || '',
    origin: apiProd.origin || undefined,
    roastLevel: (apiProd.roastLevel as 'Claro' | 'Medio' | 'Medio-Oscuro') || undefined,
    tastingNotes: apiProd.tastingNotes?.length ? apiProd.tastingNotes : undefined,
    extractionMethod: apiProd.extractionMethod || undefined,
    temperature: (apiProd.temperature as 'Caliente' | 'Frío' | 'A elección') || undefined,
    allergens: apiProd.allergens?.length ? apiProd.allergens : undefined,
    isAvailable: apiProd.isAvailable,
    isSpecialty: apiProd.isSpecialty,
    image: apiProd.imageUrl || undefined,
  };
}

export async function fetchPublicProducts(limit = 50): Promise<Product[]> {
  const response = await fetch(`${API_BASE}/menu/products?page=1&limit=${limit}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Error al consultar productos: ${response.status} ${response.statusText}`);
  }
  const json = (await response.json()) as ApiProductListResponse;
  if (!json || !Array.isArray(json.data)) {
    throw new Error('Respuesta de productos inválida');
  }

  const allApiProducts = [...json.data];
  const totalPages = json.meta?.totalPages ?? 1;
  for (let page = 2; page <= totalPages; page++) {
    const nextRes = await fetch(`${API_BASE}/menu/products?page=${page}&limit=${limit}`, {
      cache: 'no-store',
    });
    if (nextRes.ok) {
      const nextJson = (await nextRes.json()) as ApiProductListResponse;
      if (Array.isArray(nextJson?.data)) {
        allApiProducts.push(...nextJson.data);
      }
    }
  }

  return allApiProducts.map(mapApiProductToProduct);
}

export async function fetchBaristaProducts(): Promise<Product[]> {
  const response = await fetch(`${API_BASE}/barista/products`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Error al consultar productos de barra: ${response.status} ${response.statusText}`);
  }
  const json = (await response.json()) as { data?: ApiProduct[] };
  if (!json || !Array.isArray(json.data)) {
    throw new Error('Respuesta de productos inválida');
  }
  return json.data.map(mapApiProductToProduct);
}

export async function createProduct(payload: Partial<Product>): Promise<Product> {
  const body = {
    name: payload.name,
    category: payload.category || 'filtrados',
    categoryIds: payload.categoryIds?.length ? payload.categoryIds : undefined,
    menuGroup: payload.menuGroup,
    price: payload.price ?? 4.0,
    description: payload.description,
    origin: payload.origin,
    roastLevel: payload.roastLevel,
    tastingNotes: payload.tastingNotes,
    extractionMethod: payload.extractionMethod,
    temperature: payload.temperature,
    allergens: payload.allergens,
    isAvailable: payload.isAvailable ?? true,
    isSpecialty: payload.isSpecialty ?? false,
    imageUrl: payload.image,
  };

  const response = await fetch(`${API_BASE}/barista/products`, {
    method: 'POST',
    credentials: 'include',
    headers: baristaWriteHeaders(true),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const msg = Array.isArray(errorData?.message)
      ? errorData.message.join('. ')
      : errorData?.message;
    throw new Error(msg || `Error al crear producto: ${response.status}`);
  }

  const json = await response.json();
  return mapApiProductToProduct(json.data);
}

export async function updateProduct(id: string, payload: Partial<Product>): Promise<Product> {
  const body = {
    name: payload.name,
    category: payload.category,
    categoryIds: payload.categoryIds,
    menuGroup: payload.menuGroup,
    price: payload.price,
    description: payload.description,
    origin: payload.origin,
    roastLevel: payload.roastLevel,
    tastingNotes: payload.tastingNotes,
    extractionMethod: payload.extractionMethod,
    temperature: payload.temperature,
    allergens: payload.allergens,
    isAvailable: payload.isAvailable,
    isSpecialty: payload.isSpecialty,
    imageUrl: payload.image,
  };

  const response = await fetch(`${API_BASE}/barista/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: baristaWriteHeaders(true),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const msg = Array.isArray(errorData?.message)
      ? errorData.message.join('. ')
      : errorData?.message;
    throw new Error(msg || `Error al actualizar producto: ${response.status}`);
  }

  const json = await response.json();
  return mapApiProductToProduct(json.data);
}

export async function toggleProductAvailability(id: string): Promise<Product> {
  const response = await fetch(`${API_BASE}/barista/products/${encodeURIComponent(id)}/toggle-availability`, {
    method: 'PATCH',
    credentials: 'include',
    headers: baristaWriteHeaders(false),
  });

  if (!response.ok) {
    throw new Error(`Error al cambiar disponibilidad: ${response.status}`);
  }

  const json = await response.json();
  return mapApiProductToProduct(json.data);
}

export async function deleteProduct(id: string): Promise<boolean> {
  const response = await fetch(`${API_BASE}/barista/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: baristaWriteHeaders(false),
  });

  if (!response.ok) {
    throw new Error(`Error al eliminar producto: ${response.status}`);
  }

  return true;
}

export function useMenuProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFromApi, setIsFromApi] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchPublicProducts();
      setProducts(data);
      setIsFromApi(true);
      setError(null);
    } catch (err) {
      setProducts([]);
      setIsFromApi(false);
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  return {
    products,
    isLoading,
    isFromApi,
    error,
    refetch: loadProducts,
  };
}

export function useBaristaProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchBaristaProducts();
      setProducts(data);
      setError(null);
    } catch (err) {
      setProducts([]);
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  return {
    products,
    isLoading,
    error,
    refetch: loadProducts,
  };
}
