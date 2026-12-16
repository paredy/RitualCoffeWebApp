import { IsBoolean } from 'class-validator';

export class CoffeeTypePublicationDto {
  @IsBoolean()
  isPublished!: boolean;
}
