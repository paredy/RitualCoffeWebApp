import type { Types } from 'mongoose';
import type { CoffeeType } from '../schemas/coffee-type.schema.js';

export interface CoffeeTypeResponseDto {
  id: string;
  name: string;
  slug: string;
  classification: 'species' | 'variety';
  scientificName: string | null;
  description: string;
  origin: string | null;
  flavorNotes: string[];
  imageUrl: string | null;
  isPublished: boolean;
  sortOrder: number;
}

export function toCoffeeType(
  type: CoffeeType & { _id: Types.ObjectId },
): CoffeeTypeResponseDto {
  return {
    id: type._id.toHexString(),
    name: type.name,
    slug: type.slug,
    classification: type.classification,
    scientificName: type.scientificName,
    description: type.description,
    origin: type.origin,
    flavorNotes: [...type.flavorNotes],
    imageUrl: type.imageUrl,
    isPublished: type.isPublished,
    sortOrder: type.sortOrder,
  };
}
