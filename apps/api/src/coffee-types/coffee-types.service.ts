import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SqlDatabase,
  duplicateSql,
  insertRow,
  jsonArray,
  newId,
} from '../database/sql/database.js';
import type { CreateCoffeeTypeDto } from './dto/create-coffee-type.dto.js';
import type { UpdateCoffeeTypeDto } from './dto/update-coffee-type.dto.js';
import type { CoffeeTypeResponseDto } from './dto/coffee-type-response.dto.js';

const fields = [
  'name',
  'slug',
  'classification',
  'scientificName',
  'description',
  'origin',
  'flavorNotes',
  'imageUrl',
  'isPublished',
  'sortOrder',
] as const;
const projection =
  'id,name,slug,classification,scientificName,description,origin,flavorNotes,imageUrl,isPublished,sortOrder';
type Row = Omit<
  CoffeeTypeResponseDto,
  'flavorNotes' | 'isPublished' | 'sortOrder'
> & { flavorNotes: unknown; isPublished: number; sortOrder: bigint };
const view = (row: Row): CoffeeTypeResponseDto => ({
  ...row,
  flavorNotes: jsonArray(row.flavorNotes),
  isPublished: Boolean(row.isPublished),
  sortOrder: Number(row.sortOrder),
});

@Injectable()
export class CoffeeTypesService {
  constructor(@Inject(SqlDatabase) private readonly db: SqlDatabase) {}
  async listPublic() {
    return {
      data: (
        await this.db.query<Row>(
          `SELECT ${projection} FROM coffee_types WHERE isPublished=1 ORDER BY sortOrder,id`,
        )
      ).map(view),
    };
  }
  async listAll() {
    return {
      data: (
        await this.db.query<Row>(
          `SELECT ${projection} FROM coffee_types ORDER BY sortOrder,id`,
        )
      ).map(view),
    };
  }
  private async get(id: string) {
    const [row] = await this.db.query<Row>(
      `SELECT ${projection} FROM coffee_types WHERE id=?`,
      [id],
    );
    if (!row) throw new NotFoundException('Tipo de café no encontrado');
    return { data: view(row) };
  }
  async create(dto: CreateCoffeeTypeDto) {
    const id = newId();
    try {
      await insertRow(this.db, 'coffee_types', {
        id,
        name: dto.name,
        slug: dto.slug,
        classification: dto.classification,
        scientificName: dto.scientificName ?? null,
        description: dto.description,
        origin: dto.origin ?? null,
        flavorNotes: JSON.stringify(dto.flavorNotes ?? []),
        imageUrl: dto.imageUrl ?? null,
        isPublished: dto.isPublished ?? false,
        sortOrder: dto.sortOrder ?? 0,
      });
    } catch (error) {
      this.writeError(error);
    }
    return this.get(id);
  }
  async update(id: string, dto: UpdateCoffeeTypeDto) {
    const selected = fields.filter((field) => dto[field] !== undefined);
    if (!selected.length)
      throw new BadRequestException(
        'Incluye al menos un campo para actualizar',
      );
    await this.get(id);
    try {
      await this.db.execute(
        `UPDATE coffee_types SET ${selected.map((field) => `${field}=?`).join(',')} WHERE id=?`,
        [
          ...selected.map((field) =>
            field === 'flavorNotes' ? JSON.stringify(dto[field]) : dto[field],
          ),
          id,
        ],
      );
    } catch (error) {
      this.writeError(error);
    }
    return this.get(id);
  }
  async setPublication(id: string, isPublished: boolean) {
    return this.update(id, { isPublished });
  }
  async delete(id: string): Promise<{ success: true }> {
    const result = await this.db.execute(
      'DELETE FROM coffee_types WHERE id=?',
      [id],
    );
    if (!result.affectedRows)
      throw new NotFoundException('Tipo de café no encontrado');
    return { success: true };
  }
  private writeError(error: unknown): never {
    if (duplicateSql(error))
      throw new ConflictException('Ya existe un tipo de café con ese slug');
    throw error;
  }
}
