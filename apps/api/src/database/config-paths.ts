import { fileURLToPath } from 'node:url';

export function databaseEnvFiles(): string[] {
  return [
    fileURLToPath(new URL('../../.env', import.meta.url)),
    '.env',
    // Local Docker credentials are a development fallback only. Explicit DB_*
    // values in the process or apps/api/.env always take precedence.
    ...(process.env.NODE_ENV === 'production'
      ? []
      : [
          fileURLToPath(
            new URL('../../../../infrastructure/mariadb.env', import.meta.url),
          ),
        ]),
  ];
}
