import {
  IsArray,
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MenuGroup } from '../menu-group.js';

export class UpdateProductDto {
  @IsOptional()
  @IsEnum(MenuGroup)
  menuGroup?: MenuGroup;

  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  categoryIds?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0.01, { message: 'El precio debe ser mayor a $0.00' })
  @Max(200, { message: 'El precio no puede superar $200.00 USD' })
  price?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  origin?: string;

  @IsOptional()
  @IsString()
  roastLevel?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tastingNotes?: string[];

  @IsOptional()
  @IsString()
  extractionMethod?: string;

  @IsOptional()
  @IsString()
  temperature?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergens?: string[];

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsBoolean()
  isSpecialty?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(3_600_000)
  imageUrl?: string;
}
