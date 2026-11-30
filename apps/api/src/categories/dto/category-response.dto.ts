import type { PublicCategoryResponseDto } from './public-category-response.dto.js';

export interface CategoryResponseDto extends PublicCategoryResponseDto {
  sortOrder: number;
  isActive: boolean;
}
