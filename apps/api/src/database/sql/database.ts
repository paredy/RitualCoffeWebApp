import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, type Pool, type PoolConfig } from 'mariadb';
import { randomBytes } from 'node:crypto';

export const newId = () => randomBytes(12).toString('hex');
export const validId = (value: string) => /^[a-f0-9]{24}$/i.test(value);
export const duplicateSql = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  Reflect.get(error, 'errno') === 1062;
export interface SqlExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    values?: unknown[],
  ): Promise<T[]>;
  execute(sql: string, values?: unknown[]): Promise<{ affectedRows: number }>;
}
export function sqlConfig(
  config: Pick<ConfigService, 'get' | 'getOrThrow'>,
): PoolConfig {
  const port = Number(config.get<string>('DB_PORT') ?? '3306');
  const database = config.getOrThrow<string>('DB_DATABASE');
  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !/^[a-zA-Z0-9_]+$/.test(database)
  )
    throw new Error('Revisa DB_PORT y DB_DATABASE');
  return {
    host: config.get<string>('DB_HOST') ?? '127.0.0.1',
    port,
    user: config.getOrThrow<string>('DB_USER'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database,
    connectionLimit: 5,
    charset: 'utf8mb4',
    timezone: 'Z',
    decimalAsNumber: false,
    bigIntAsNumber: false,
    multipleStatements: false,
    trace: false,
  };
}

@Injectable()
export class SqlDatabase implements SqlExecutor, OnModuleInit, OnModuleDestroy {
  readonly pool: Pool;
  constructor(@Inject(ConfigService) config: ConfigService) {
    this.pool = createPool(sqlConfig(config));
  }
  async onModuleInit() {
    await this.query('SELECT 1');
  }
  async onModuleDestroy() {
    await this.pool.end();
  }
  async query<T = Record<string, unknown>>(
    sql: string,
    values: unknown[] = [],
  ): Promise<T[]> {
    return this.pool.query(sql, values) as Promise<T[]>;
  }
  async execute(
    sql: string,
    values: unknown[] = [],
  ): Promise<{ affectedRows: number }> {
    return this.pool.query(sql, values);
  }
  async transaction<T>(
    work: (connection: SqlExecutor) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const executor: SqlExecutor = {
        query: <R>(sql: string, values: unknown[] = []) =>
          connection.query(sql, values) as Promise<R[]>,
        execute: (sql, values = []) => connection.query(sql, values),
      };
      const result = await work(executor);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      await connection.release();
    }
  }
}
@Global()
@Module({ providers: [SqlDatabase], exports: [SqlDatabase] })
export class SqlDatabaseModule {}

export function jsonArray(value: unknown): string[] {
  const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (
    !Array.isArray(parsed) ||
    !parsed.every((item) => typeof item === 'string')
  )
    throw new Error('Lista almacenada inválida');
  return parsed;
}
export function decimalText(value: unknown, scale = 2, precision = 34): string {
  const text = typeof value === 'string' ? value : '';
  if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(text))
    throw new Error('Importe decimal inválido');
  const [whole, fraction = ''] = text.split('.');
  if (whole.length > precision - scale || fraction.length > scale)
    throw new Error(
      'Importe fuera de precisión; no se redondea automáticamente',
    );
  return `${whole}.${fraction.padEnd(scale, '0')}`;
}
export async function insertRow(
  db: SqlExecutor,
  table: string,
  row: Record<string, unknown>,
) {
  if (
    !/^[a-z_]+$/.test(table) ||
    !Object.keys(row).every((key) => /^[a-zA-Z]+$/.test(key))
  )
    throw new Error('Identificador SQL inválido');
  const entries = Object.entries(row).filter(
    ([, value]) => value !== undefined,
  );
  return db.execute(
    `INSERT INTO ${table} (${entries.map(([key]) => `\`${key}\``).join(',')}) VALUES (${entries.map(() => '?').join(',')})`,
    entries.map(([, value]) => value),
  );
}
