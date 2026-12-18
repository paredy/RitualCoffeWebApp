import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SqlDatabase,
  decimalText,
  duplicateSql,
  insertRow,
  jsonArray,
  newId,
  validId,
  type SqlExecutor,
} from '../database/sql/database.js';
import type { ListPublicProductsQueryDto } from './dto/list-public-products-query.dto.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';
import type {
  PublicProductListResponseDto,
  PublicProductResponseDto,
} from './dto/public-product-response.dto.js';

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  pricingType: 'fixed' | 'variant';
  price: string | null;
  imageUrl: string | null;
  origin: string | null;
  roastLevel: string | null;
  tastingNotes: unknown;
  extractionMethod: string | null;
  temperature: string | null;
  allergens: unknown;
  isSpecialty: number;
  isAvailable: number;
  categoryName: string;
  categorySlug: string;
}
type Option = {
  code: string;
  name: string;
  price: string;
  isAvailable: number;
  sortOrder?: bigint;
  maxQuantity?: bigint;
};
const join = 'FROM products p JOIN categories c ON c.id=p.categoryId';
const select = 'SELECT p.*,c.name AS categoryName,c.slug AS categorySlug';
const publicWhere =
  "p.isVisible=1 AND p.isAvailable=1 AND p.isArchived=0 AND c.isActive=1 AND (p.pricingType='fixed' OR EXISTS(SELECT 1 FROM product_variants v WHERE v.productId=p.id AND v.isAvailable=1))";
const filterId = (id: string) => (validId(id) ? 'id' : 'slug');

@Injectable()
export class ProductsService {
  constructor(@Inject(SqlDatabase) private readonly db: SqlDatabase) {}
  private async view(
    row: ProductRow,
    db: SqlExecutor = this.db,
  ): Promise<PublicProductResponseDto> {
    const variants = await db.query<Option>(
      'SELECT code,name,price,isAvailable FROM product_variants WHERE productId=? AND isAvailable=1 ORDER BY sortOrder,code',
      [row.id],
    );
    const extras = await db.query<Option>(
      'SELECT code,name,price,isAvailable,maxQuantity FROM product_extras WHERE productId=? AND isAvailable=1 ORDER BY position,code',
      [row.id],
    );
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      category: {
        id: row.categoryId,
        name: row.categoryName,
        slug: row.categorySlug,
      },
      pricingType: row.pricingType,
      price: row.price === null ? null : decimalText(row.price),
      currency: 'USD',
      imageUrl: row.imageUrl,
      isAvailable: Boolean(row.isAvailable),
      origin: row.origin,
      roastLevel: row.roastLevel,
      tastingNotes: jsonArray(row.tastingNotes),
      extractionMethod: row.extractionMethod,
      temperature: row.temperature,
      allergens: jsonArray(row.allergens),
      isSpecialty: Boolean(row.isSpecialty),
      variants: variants.map((v) => ({
        code: v.code,
        name: v.name,
        price: decimalText(v.price),
        isAvailable: true,
      })),
      extras: extras.map((e) => ({
        code: e.code,
        name: e.name,
        price: decimalText(e.price),
        isAvailable: true,
        maxQuantity: Number(e.maxQuantity),
      })),
    };
  }
  async listPublic(
    query: ListPublicProductsQueryDto,
  ): Promise<PublicProductListResponseDto> {
    const { page, limit, category } = query;
    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset))
      throw new BadRequestException('La página solicitada está fuera de rango');
    return this.db.transaction(async (db) => {
      const where = publicWhere + (category ? ' AND c.slug=?' : '');
      const params = category ? [category] : [];
      const [count] = await db.query<{ total: bigint }>(
        `SELECT COUNT(*) AS total ${join} WHERE ${where}`,
        params,
      );
      const rows = await db.query<ProductRow>(
        `${select} ${join} WHERE ${where} ORDER BY p.sortOrder,p.id LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      );
      const total = Number(count.total);
      return {
        data: await Promise.all(rows.map((row) => this.view(row, db))),
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    });
  }
  async listBarista(): Promise<{ data: PublicProductResponseDto[] }> {
    return this.db.transaction(async (db) => {
      const rows = await db.query<ProductRow>(
        `${select} ${join} WHERE p.isArchived=0 ORDER BY c.sortOrder,p.sortOrder,p.id`,
      );
      return {
        data: await Promise.all(rows.map((row) => this.view(row, db))),
      };
    });
  }
  async findPublicBySlug(slug: string) {
    const [row] = await this.db.query<ProductRow>(
      `${select} ${join} WHERE ${publicWhere} AND p.slug=?`,
      [slug],
    );
    if (!row) throw new NotFoundException('Producto no encontrado');
    return { data: await this.view(row) };
  }
  private async writeView(id: string) {
    const [row] = await this.db.query<ProductRow>(
      `${select} ${join} WHERE p.id=?`,
      [id],
    );
    if (!row) throw new NotFoundException('Producto no encontrado');
    return { data: await this.view(row) };
  }
  private async category(value: string, db: SqlExecutor = this.db) {
    const [row] = await db.query<{ id: string }>(
      'SELECT id FROM categories WHERE id=? OR slug=? ORDER BY id=? DESC LIMIT 1',
      [value, value, value],
    );
    if (!row) throw new BadRequestException(`Categoría no válida: ${value}`);
    return row.id;
  }
  private fields(
    dto: UpdateProductDto | CreateProductDto,
  ): Record<string, unknown> {
    const row: Record<string, unknown> = {};
    for (const field of [
      'name',
      'description',
      'imageUrl',
      'origin',
      'roastLevel',
      'extractionMethod',
      'temperature',
    ] as const) {
      if (dto[field] !== undefined)
        row[field] =
          dto[field]?.trim() || (field === 'description' ? '' : null);
    }
    if (dto.price !== undefined) row.price = decimalText(dto.price.toFixed(2));
    for (const field of ['tastingNotes', 'allergens'] as const)
      if (dto[field] !== undefined) row[field] = JSON.stringify(dto[field]);
    for (const field of ['isSpecialty', 'isAvailable'] as const)
      if (dto[field] !== undefined) row[field] = dto[field];
    return row;
  }
  async create(dto: CreateProductDto) {
    const categoryId = await this.category(dto.category);
    const base =
      dto.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'producto';
    const id = newId();
    const [order] = await this.db.query<{ value: bigint | null }>(
      'SELECT MAX(sortOrder) AS value FROM products',
    );
    for (let suffix = 0; suffix < 10000; suffix++) {
      try {
        await insertRow(this.db, 'products', {
          id,
          name: dto.name.trim(),
          slug: suffix ? `${base}-${suffix}` : base,
          description: '',
          categoryId,
          pricingType: 'fixed',
          price: decimalText(dto.price.toFixed(2)),
          isVisible: true,
          sortOrder: Number(order.value ?? 0) + 1,
          ...this.fields(dto),
        });
        return this.writeView(id);
      } catch (error) {
        if (!duplicateSql(error)) throw error;
      }
    }
    throw new BadRequestException('No se pudo asignar un slug único');
  }
  async update(id: string, dto: UpdateProductDto) {
    const key = filterId(id);
    const [existing] = await this.db.query<{ id: string }>(
      `SELECT id FROM products WHERE ${key}=?`,
      [id],
    );
    if (!existing) throw new NotFoundException('Producto no encontrado');
    const fields = this.fields(dto);
    if (dto.category) fields.categoryId = await this.category(dto.category);
    if (Object.keys(fields).length)
      await this.db.execute(
        `UPDATE products SET ${Object.keys(fields)
          .map((field) => `${field}=?`)
          .join(',')} WHERE id=?`,
        [...Object.values(fields), existing.id],
      );
    return this.writeView(existing.id);
  }
  async toggleAvailability(id: string) {
    const key = filterId(id);
    const [row] = await this.db.query<{ id: string }>(
      `SELECT id FROM products WHERE ${key}=?`,
      [id],
    );
    if (!row) throw new NotFoundException('Producto no encontrado');
    await this.db.execute(
      'UPDATE products SET isAvailable=NOT isAvailable WHERE id=?',
      [row.id],
    );
    return this.writeView(row.id);
  }
  async delete(id: string) {
    const result = await this.db.execute(
      `DELETE FROM products WHERE ${filterId(id)}=?`,
      [id],
    );
    if (!result.affectedRows)
      throw new NotFoundException('Producto no encontrado');
    return { success: true };
  }
}
