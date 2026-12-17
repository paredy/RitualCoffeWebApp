import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  decimalText,
  newId,
  SqlDatabase,
} from '../database/sql/database.js';
import type { CreateSyrupDto, UpdateSyrupDto } from './dto/syrup.dto.js';

export interface SyrupView {
  id: string;
  name: string;
  price: string;
  isAvailable: boolean;
  sortOrder: number;
}

interface SyrupRow {
  id: string;
  name: string;
  price: string | number;
  isAvailable: number | boolean;
  sortOrder: number | bigint;
}

const DEFAULT_MONIN_SYRUPS = [
  'Almendra',
  'Macadamia',
  'Caramelo',
  'Caramelo Salado',
  'Crema Irlandesa',
  'Pistacho',
  'Rosas',
  'Avellana',
  'Vainilla Francesa',
  'Marshmallows Tostados',
  'Spicy Honey',
  'Calabaza',
  'Mojito',
  'Flor de Sauco',
  'Amaretto',
  'Coco',
  'Durazno',
];

function toSyrupView(row: SyrupRow): SyrupView {
  return {
    id: row.id,
    name: row.name,
    price: decimalText(String(row.price), 2),
    isAvailable: Boolean(row.isAvailable),
    sortOrder: Number(row.sortOrder),
  };
}

@Injectable()
export class SyrupsService {
  constructor(@Inject(SqlDatabase) private readonly db: SqlDatabase) {}

  private async ensureSeededIfEmpty(): Promise<void> {
    const countRows = await this.db.query<{ total: number | bigint }>(
      'SELECT COUNT(*) AS total FROM syrups',
    );
    if (Number(countRows[0]?.total ?? 0) > 0) return;

    for (let i = 0; i < DEFAULT_MONIN_SYRUPS.length; i++) {
      await this.db.execute(
        'INSERT IGNORE INTO syrups (id, name, price, isAvailable, sortOrder) VALUES (?, ?, ?, 1, ?)',
        [newId(), DEFAULT_MONIN_SYRUPS[i], '0.75', i + 1],
      );
    }
  }

  async listPublic(): Promise<{ data: { price: string; flavors: SyrupView[] } }> {
    await this.ensureSeededIfEmpty();
    const rows = await this.db.query<SyrupRow>(
      'SELECT id, name, price, isAvailable, sortOrder FROM syrups WHERE isAvailable = 1 ORDER BY sortOrder ASC, name ASC',
    );
    const flavors = rows.map(toSyrupView);
    const price = flavors[0]?.price ?? '0.75';
    return { data: { price, flavors } };
  }

  async listAll(): Promise<{ data: SyrupView[] }> {
    await this.ensureSeededIfEmpty();
    const rows = await this.db.query<SyrupRow>(
      'SELECT id, name, price, isAvailable, sortOrder FROM syrups ORDER BY sortOrder ASC, name ASC',
    );
    return { data: rows.map(toSyrupView) };
  }

  async create(dto: CreateSyrupDto): Promise<{ data: SyrupView }> {
    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM syrups WHERE LOWER(name) = LOWER(?) LIMIT 1',
      [dto.name],
    );
    if (existing.length > 0) {
      throw new ConflictException('Ya existe un jarabe con ese nombre');
    }

    const maxSortRows = await this.db.query<{ maxSort: number | bigint | null }>(
      'SELECT MAX(sortOrder) AS maxSort FROM syrups',
    );
    const sortOrder = Number(maxSortRows[0]?.maxSort ?? 0) + 1;
    const id = newId();
    const price = decimalText(String(dto.price ?? 0.75), 2);
    const isAvailable = dto.isAvailable ?? true;

    await this.db.execute(
      'INSERT INTO syrups (id, name, price, isAvailable, sortOrder) VALUES (?, ?, ?, ?, ?)',
      [id, dto.name, price, isAvailable ? 1 : 0, sortOrder],
    );

    return {
      data: {
        id,
        name: dto.name,
        price,
        isAvailable,
        sortOrder,
      },
    };
  }

  async update(id: string, dto: UpdateSyrupDto): Promise<{ data: SyrupView }> {
    if (!/^[a-f0-9]{24}$/.test(id)) {
      throw new BadRequestException('Identificador de jarabe no válido');
    }

    const rows = await this.db.query<SyrupRow>(
      'SELECT id, name, price, isAvailable, sortOrder FROM syrups WHERE id = ? LIMIT 1',
      [id],
    );
    const current = rows[0];
    if (!current) {
      throw new NotFoundException('Jarabe no encontrado');
    }

    const nextName = dto.name ?? current.name;
    if (nextName.toLowerCase() !== current.name.toLowerCase()) {
      const conflict = await this.db.query<{ id: string }>(
        'SELECT id FROM syrups WHERE LOWER(name) = LOWER(?) AND id <> ? LIMIT 1',
        [nextName, id],
      );
      if (conflict.length > 0) {
        throw new ConflictException('Ya existe otro jarabe con ese nombre');
      }
    }

    const nextPrice =
      dto.price !== undefined
        ? decimalText(String(dto.price), 2)
        : decimalText(String(current.price), 2);
    const nextAvailable =
      dto.isAvailable !== undefined ? dto.isAvailable : Boolean(current.isAvailable);

    await this.db.execute(
      'UPDATE syrups SET name = ?, price = ?, isAvailable = ? WHERE id = ?',
      [nextName, nextPrice, nextAvailable ? 1 : 0, id],
    );

    return {
      data: {
        id,
        name: nextName,
        price: nextPrice,
        isAvailable: nextAvailable,
        sortOrder: Number(current.sortOrder),
      },
    };
  }

  async updateAllPrices(price: number): Promise<{ data: SyrupView[] }> {
    const formatted = decimalText(String(price), 2);
    await this.db.execute('UPDATE syrups SET price = ?', [formatted]);
    return this.listAll();
  }

  async delete(id: string): Promise<{ success: boolean }> {
    if (!/^[a-f0-9]{24}$/.test(id)) {
      throw new BadRequestException('Identificador de jarabe no válido');
    }
    const result = await this.db.execute('DELETE FROM syrups WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new NotFoundException('Jarabe no encontrado');
    }
    return { success: true };
  }
}
