import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateSyrupDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsNumber()
  @Min(0.01, { message: 'El precio del jarabe debe ser mayor a $0.00' })
  @Max(20, { message: 'El precio del jarabe no puede superar $20.00 USD' })
  price?: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class UpdateSyrupDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.01, { message: 'El precio del jarabe debe ser mayor a $0.00' })
  @Max(20, { message: 'El precio del jarabe no puede superar $20.00 USD' })
  price?: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class UpdateAllSyrupsPriceDto {
  @IsNumber()
  @Min(0.01, { message: 'El precio del jarabe debe ser mayor a $0.00' })
  @Max(20, { message: 'El precio del jarabe no puede superar $20.00 USD' })
  price!: number;
}
