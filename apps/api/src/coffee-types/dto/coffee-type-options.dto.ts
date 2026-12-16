import { Transform } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export const trimCoffeeText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CoffeeTypeOptionsDto {
  @IsOptional()
  @Transform(trimCoffeeText)
  @IsString()
  scientificName?: string | null;

  @IsOptional()
  @Transform(trimCoffeeText)
  @IsString()
  origin?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? value.map((note: unknown) =>
          typeof note === 'string' ? note.trim() : note,
        )
      : value,
  )
  @IsArray()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  flavorNotes?: string[];

  @IsOptional()
  @Transform(trimCoffeeText)
  @IsString()
  imageUrl?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  isPublished?: boolean;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  sortOrder?: number;
}
