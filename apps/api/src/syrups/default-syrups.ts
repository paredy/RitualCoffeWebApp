import { newId } from '../database/sql/database.js';

export const DEFAULT_MONIN_SYRUPS = [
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
] as const;

interface SqlExecutor {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
}

export async function ensureDefaultSyrupsSeeded(
  executor: SqlExecutor,
): Promise<void> {
  const countRows = await executor.query<{ total: number | bigint }>(
    'SELECT COUNT(*) AS total FROM syrups',
  );
  if (Number(countRows[0]?.total ?? 0) > 0) return;

  for (let i = 0; i < DEFAULT_MONIN_SYRUPS.length; i++) {
    await executor.execute(
      'INSERT IGNORE INTO syrups (id, name, price, isAvailable, sortOrder) VALUES (?, ?, ?, 1, ?)',
      [newId(), DEFAULT_MONIN_SYRUPS[i], '0.75', i + 1],
    );
  }
}
