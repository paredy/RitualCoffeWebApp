import type { MenuGroup, MenuGroupInfo } from './menu';

export interface PublicMenuCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
}

export interface PublicMenuProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: Pick<PublicMenuCategory, "id" | "name" | "slug">;
  categories?: Array<Pick<PublicMenuCategory, "id" | "name" | "slug">>;
  menuGroup: MenuGroup;
  pricingType: "fixed" | "variant";
  price: string | null;
  currency: "USD";
  imageUrl: string | null;
  isAvailable: boolean;
  origin?: string | null;
  roastLevel?: string | null;
  tastingNotes?: string[];
  extractionMethod?: string | null;
  temperature?: string | null;
  allergens?: string[];
  isSpecialty?: boolean;
  variants: Array<{
    code: string;
    name: string;
    price: string;
    isAvailable: boolean;
  }>;
  extras: Array<{
    code: string;
    name: string;
    price: string;
    isAvailable: boolean;
    maxQuantity: number;
  }>;
}

export interface PublicMenu {
  categories: PublicMenuCategory[];
  products: PublicMenuProduct[];
  groups: MenuGroupInfo[];
}
