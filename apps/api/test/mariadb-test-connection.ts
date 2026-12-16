import { ConfigService } from '@nestjs/config';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SqlDatabase } from '../src/database/sql/database.js';

export function testSqlDatabase() {
  const fixture = fileURLToPath(
    new URL('../../../artifacts/mariadb-test.config.json', import.meta.url),
  );
  const values = existsSync(fixture)
    ? (JSON.parse(
        readFileSync(fixture, 'utf8').replace(/^\uFEFF/, ''),
      ) as Record<string, string>)
    : {
        DB_HOST: process.env.TEST_DB_HOST,
        DB_PORT: process.env.TEST_DB_PORT,
        DB_USER: process.env.TEST_DB_USER,
        DB_PASSWORD: process.env.TEST_DB_PASSWORD,
        DB_DATABASE: process.env.TEST_DB_DATABASE,
      };
  if (
    !['127.0.0.1', 'localhost'].includes(values.DB_HOST ?? '') ||
    values.DB_DATABASE !== 'ritual_coffee_test'
  )
    throw new Error(
      'Las pruebas requieren MariaDB local y ritual_coffee_test; nunca se usa la base de la aplicación',
    );
  return new SqlDatabase(new ConfigService(values));
}
