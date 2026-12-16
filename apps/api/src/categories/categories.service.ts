import { ConflictException, Inject, Injectable } from '@nestjs/common';
import {
  SqlDatabase,
  duplicateSql,
  insertRow,
  newId,
} from '../database/sql/database.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { PublicCategoryResponseDto } from './dto/public-category-response.dto.js';

@Injectable()
export class CategoriesService {
  constructor(@Inject(SqlDatabase) private readonly db: SqlDatabase) {}
  async listPublic(): Promise<{ data: PublicCategoryResponseDto[] }> {
    return {
      data: await this.db.query<PublicCategoryResponseDto>(
        'SELECT id,name,slug,description,imageUrl FROM categories WHERE isActive=1 ORDER BY sortOrder,id',
      ),
    };
  }
  async create(dto: CreateCategoryDto) {
    const id = newId();
    try {
      await insertRow(this.db, 'categories', {
        id,
        name: dto.name,
        slug: dto.slug,
        description: dto.description ?? '',
        imageUrl: dto.imageUrl ?? null,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      });
    } catch (error) {
      if (duplicateSql(error))
        throw new ConflictException('Ya existe una categoría con ese slug');
      throw error;
    }
    const [row] = await this.db.query<
      PublicCategoryResponseDto & { sortOrder: number; isActive: number }
    >(
      'SELECT id,name,slug,description,imageUrl,sortOrder,isActive FROM categories WHERE id=?',
      [id],
    );
    return {
      data: {
        ...row,
        sortOrder: Number(row.sortOrder),
        isActive: Boolean(row.isActive),
      },
    };
  }
}
