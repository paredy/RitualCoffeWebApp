export interface CoffeeType {
  id: string;
  name: string;
  slug: string;
  classification: "species" | "variety";
  scientificName: string | null;
  description: string;
  origin: string | null;
  flavorNotes: string[];
  imageUrl: string | null;
  isPublished: boolean;
  sortOrder: number;
}

export type CoffeeTypeInput = Omit<CoffeeType, "id">;

export function isCoffeeType(value: unknown): value is CoffeeType {
  if (typeof value !== "object" || value === null) return false;
  const type = value as Record<string, unknown>;
  return (
    typeof type.id === "string" &&
    type.id.length > 0 &&
    typeof type.name === "string" &&
    typeof type.slug === "string" &&
    (type.classification === "species" || type.classification === "variety") &&
    (type.scientificName === null || typeof type.scientificName === "string") &&
    typeof type.description === "string" &&
    (type.origin === null || typeof type.origin === "string") &&
    Array.isArray(type.flavorNotes) &&
    type.flavorNotes.every((note: unknown) => typeof note === "string") &&
    (type.imageUrl === null || typeof type.imageUrl === "string") &&
    typeof type.isPublished === "boolean" &&
    typeof type.sortOrder === "number" &&
    Number.isSafeInteger(type.sortOrder) &&
    type.sortOrder >= 0
  );
}
