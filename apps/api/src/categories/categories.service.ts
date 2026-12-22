import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SqlDatabase,
  duplicateSql,
  insertRow,
  newId,
} from '../database/sql/database.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';
import type { PublicCategoryResponseDto } from './dto/public-category-response.dto.js';

interface CategoryRow extends PublicCategoryResponseDto {
  sortOrder: number | bigint;
  isActive: number | boolean;
}

function categoryView(row: CategoryRow) {
  return { ...row, sortOrder: Number(row.sortOrder), isActive: Boolean(row.isActive) };
}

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
    const [row] = await this.db.query<CategoryRow>(
      'SELECT id,name,slug,description,imageUrl,sortOrder,isActive FROM categories WHERE id=?',
      [id],
    );
    return { data: categoryView(row) };
  }

  async listAll() {
    const rows = await this.db.query<CategoryRow>(
      'SELECT id,name,slug,description,imageUrl,sortOrder,isActive FROM categories ORDER BY sortOrder,id',
    );
    return { data: rows.map(categoryView) };
  }

  private async findId(idOrSlug: string): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      'SELECT id FROM categories WHERE id=? OR slug=? LIMIT 1',
      [idOrSlug, idOrSlug],
    );
    if (!row) throw new NotFoundException('Categoría no encontrada');
    return row.id;
  }

  async update(idOrSlug: string, dto: UpdateCategoryDto) {
    const id = await this.findId(idOrSlug);
    const fields: Record<string, unknown> = {};
    for (const field of ['name', 'slug', 'description', 'imageUrl', 'sortOrder', 'isActive'] as const) {
      if (dto[field] !== undefined) fields[field] = dto[field];
    }
    if (Object.keys(fields).length) {
      try {
        await this.db.execute(
          `UPDATE categories SET ${Object.keys(fields).map((field) => `${field}=?`).join(',')} WHERE id=?`,
          [...Object.values(fields), id],
        );
      } catch (error) {
        if (duplicateSql(error)) throw new ConflictException('Ya existe una categoría con ese slug');
        throw error;
      }
    }
    const [row] = await this.db.query<CategoryRow>(
      'SELECT id,name,slug,description,imageUrl,sortOrder,isActive FROM categories WHERE id=?',
      [id],
    );
    return { data: categoryView(row) };
  }

  async toggleActive(idOrSlug: string) {
    const id = await this.findId(idOrSlug);
    await this.db.execute('UPDATE categories SET isActive=NOT isActive WHERE id=?', [id]);
    const [row] = await this.db.query<CategoryRow>(
      'SELECT id,name,slug,description,imageUrl,sortOrder,isActive FROM categories WHERE id=?',
      [id],
    );
    return { data: categoryView(row) };
  }

  async delete(idOrSlug: string) {
    const id = await this.findId(idOrSlug);
    const [references] = await this.db.query<{ total: number | bigint }>(
      'SELECT COUNT(DISTINCT p.id) AS total FROM products p LEFT JOIN product_categories pc ON pc.productId=p.id WHERE p.categoryId=? OR pc.categoryId=?',
      [id, id],
    );
    if (Number(references.total) > 0) {
      throw new ConflictException('Reasigna los productos antes de eliminar esta categoría');
    }
    const result = await this.db.execute('DELETE FROM categories WHERE id=?', [id]);
    if (!result.affectedRows) throw new NotFoundException('Categoría no encontrada');
    return { success: true };
  }
}
