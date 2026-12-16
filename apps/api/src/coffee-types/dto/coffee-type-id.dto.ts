import { IsMongoId } from 'class-validator';

export class CoffeeTypeIdDto {
  @IsMongoId()
  id!: string;
}
