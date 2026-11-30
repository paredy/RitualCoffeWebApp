import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches, MinLength } from 'class-validator';
import { CODE_PATTERN } from '../../common/schema-validation.js';
import {
  CoffeeTypeOptionsDto,
  trimCoffeeText,
} from './coffee-type-options.dto.js';

export class CreateCoffeeTypeDto extends CoffeeTypeOptionsDto {
  @Transform(trimCoffeeText)
  @IsString()
  @MinLength(1)
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @Matches(CODE_PATTERN)
  slug!: string;

  @IsIn(['species', 'variety'])
  classification!: 'species' | 'variety';

  @Transform(trimCoffeeText)
  @IsString()
  @MinLength(1)
  description!: string;
}
