import { Transform } from 'class-transformer';
import {
  IsIn,
  IsString,
  Matches,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { CODE_PATTERN } from '../../common/schema-validation.js';
import {
  CoffeeTypeOptionsDto,
  trimCoffeeText,
} from './coffee-type-options.dto.js';

export class UpdateCoffeeTypeDto extends CoffeeTypeOptionsDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(trimCoffeeText)
  @IsString()
  @MinLength(1)
  name?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @Matches(CODE_PATTERN)
  slug?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(['species', 'variety'])
  classification?: 'species' | 'variety';

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(trimCoffeeText)
  @IsString()
  @MinLength(1)
  description?: string;
}
