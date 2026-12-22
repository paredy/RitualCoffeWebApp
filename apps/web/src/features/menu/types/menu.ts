export type MenuCategory = 
  | 'todos'
  | 'espresso'
  | 'filtrados'
  | 'frias'
  | 'cocteles'
  | 'pasteleria'
  | 'en-grano';

export const MAIN_MENU_GROUPS = [
  { id: 'brewing', label: 'Brewings y filtrados' },
  { id: 'hot', label: 'Bebidas Calientes' },
  { id: 'cold', label: 'Bebidas Frías' },
  { id: 'cocktails', label: 'Cócteles' },
  { id: 'food', label: 'Comida' },
] as const;

export type MenuGroup = (typeof MAIN_MENU_GROUPS)[number]['id'];

/** A main menu group as stored in the database (name, description and order are editable). */
export interface MenuGroupInfo {
  id: MenuGroup;
  name: string;
  description: string;
  sortOrder: number;
}

export const isMenuGroupId = (value: unknown): value is MenuGroup =>
  MAIN_MENU_GROUPS.some((group) => group.id === value);

/** Fallback used when the groups cannot be loaded from the API. */
export const DEFAULT_MENU_GROUPS: MenuGroupInfo[] = MAIN_MENU_GROUPS.map((group, index) => ({
  id: group.id,
  name: group.label,
  description: '',
  sortOrder: (index + 1) * 10,
}));

export function suggestedMenuGroup(categorySlug: string): MenuGroup {
  const slug = categorySlug.toLowerCase();
  if (slug.includes('filtrad') || slug.includes('brew')) return 'brewing';
  if (slug.includes('coctel') || slug.includes('cocktail')) return 'cocktails';
  if (slug.includes('fria') || slug.includes('cold')) return 'cold';
  if (slug.includes('comida') || slug.includes('food') || slug.includes('pastel')) return 'food';
  return 'hot';
}

export interface Product {
  id: string;
  name: string;
  category: MenuCategory;
  menuGroup?: MenuGroup;
  categoryIds?: string[];
  categories?: Array<{ id: string; name: string; slug: string }>;
  price: number;
  description: string;
  origin?: string;
  roastLevel?: 'Claro' | 'Medio' | 'Medio-Oscuro';
  tastingNotes?: string[];
  extractionMethod?: string;
  temperature?: 'Caliente' | 'Frío' | 'A elección';
  allergens?: string[];
  isAvailable: boolean;
  isSpecialty?: boolean;
  image?: string;
}
