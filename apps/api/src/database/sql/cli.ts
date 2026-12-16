import 'reflect-metadata';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { schemaStatements, schemaVersion } from './schema.js';
import { SqlDatabase } from './database.js';
import { importSqlMenu, validateSqlMenu } from './menu.js';
import { databaseEnvFiles } from '../config-paths.js';

export async function cliDatabase() {
  await ConfigModule.forRoot({
    envFilePath: databaseEnvFiles(),
  });
  return new SqlDatabase(new ConfigService());
}
export async function prepareSql(db: SqlDatabase) {
  const tables = await db.query<{ name: string }>(
    'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()',
  );
  if (
    tables.length &&
    !tables.some((table) => table.name === 'schema_migrations')
  )
    throw new Error(
      'La base contiene tablas ajenas a esta migración; utiliza una base nueva y exclusiva',
    );
  // MariaDB DDL commits implicitly: each additive statement is rerunnable.
  for (const statement of schemaStatements) await db.execute(statement);
  await db.execute('INSERT IGNORE INTO schema_migrations(version) VALUES (?)', [
    schemaVersion,
  ]);
}

async function main() {
  const [command, ...raw] = process.argv.slice(2);
  const flags = raw.filter((arg) => arg !== '--');
  if (
    flags.some(
      (flag) => !['--apply', '--dry-run', '--validate'].includes(flag),
    ) ||
    flags.length > 1
  )
    throw new Error('Opciones inválidas');
  if (command === 'schema' && !flags.length) {
    console.log(
      schemaStatements.join(';\n\n') +
        `;\nINSERT IGNORE INTO schema_migrations(version) VALUES ('${schemaVersion}');`,
    );
    return;
  }
  if (command === 'menu' && flags[0] === '--validate') {
    validateSqlMenu();
    console.log('41 productos validados sin abrir la base de datos.');
    return;
  }
  if (!['prepare', 'menu', 'sessions:clean'].includes(command))
    throw new Error('Comando inválido: prepare, menu, schema o sessions:clean');
  if (command !== 'menu' && flags[0] !== '--apply')
    throw new Error('Requiere --apply explícito');
  const db = await cliDatabase();
  try {
    if (command === 'prepare') {
      await prepareSql(db);
      console.log(
        'Esquema MariaDB preparado sin borrar ni modificar registros existentes.',
      );
    } else if (command === 'sessions:clean') {
      await db.execute('DELETE FROM sessions WHERE expiresAt<=?', [new Date()]);
      console.log('Sesiones vencidas eliminadas.');
    } else {
      const result = await importSqlMenu(db, undefined, flags[0] === '--apply');
      console.table(result.report);
      console.log(result.inserted);
    }
  } finally {
    await db.onModuleDestroy();
  }
}

// Safe to import the helpers from other CLIs/tests without running a command.
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  try {
    await main();
  } catch {
    console.error(
      'No se completó el comando MariaDB. Revisa argumentos, configuración, esquema y conexión.',
    );
    process.exitCode = 1;
  }
}
