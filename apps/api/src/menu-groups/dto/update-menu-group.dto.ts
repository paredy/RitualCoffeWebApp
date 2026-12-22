import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateMenuGroupDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsString()
  @MaxLength(500)
  description!: string;

  @IsInt()
  @Min(0)
  @Max(100000)
  sortOrder!: number;
}
