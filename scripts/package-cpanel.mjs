import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const api = readJson(resolve(root, 'apps/api/package.json'));
const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
const manifest = readJson(resolve(root, 'apps/web/dist/manifest.webmanifest'));
if (!html.includes('/app/assets/') || manifest.start_url !== '/app/' || manifest.scope !== '/app/') {
  throw new Error('Primero genera el frontend con build:cpanel; este paquete requiere /app/.');
}
if (!existsSync(resolve(root, 'apps/api/dist/main.js'))) throw new Error('Falta compilar el backend.');
// Pin direct dependencies to the versions installed and tested in this workspace.
const dependencies = Object.fromEntries(Object.keys(api.dependencies).map((name) => [name, readJson(resolve(root, 'apps/api/node_modules', name, 'package.json')).version]));
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const output = resolve(root, 'artifacts', `cpanel-mariadb-${stamp}`);
mkdirSync(output, { recursive: true });
cpSync(resolve(root, 'apps/web/dist'), resolve(output, 'frontend'), { recursive: true });
cpSync(resolve(root, 'deploy/cpanel/frontend.htaccess'), resolve(output, 'frontend/.htaccess'));
cpSync(resolve(root, 'apps/api/dist'), resolve(output, 'backend/dist'), { recursive: true });
cpSync(resolve(root, 'apps/api/app.cjs'), resolve(output, 'backend/app.cjs'));
cpSync(resolve(root, 'deploy/cpanel/api.env.example'), resolve(output, 'backend/api.env.example'));
const { schemaStatements, schemaVersion } = await import(pathToFileURL(resolve(root, 'apps/api/dist/database/sql/schema.js')).href);
writeFileSync(resolve(output, 'backend/schema.sql'), schemaStatements.join(';\n\n') + `;\nINSERT IGNORE INTO schema_migrations(version) VALUES ('${schemaVersion}');\n`);
writeFileSync(resolve(output, 'backend/package.json'), JSON.stringify({ name: 'ritual-api-production', version: api.version, private: true, type: 'module', engines: { node: '22.x' }, scripts: { start: 'node app.cjs', 'db:prepare': 'node dist/database/sql/cli.js prepare', 'menu:import': 'node dist/database/sql/cli.js menu', 'users:create-admin': 'node dist/users/create-admin.js', 'sessions:clean': 'node dist/database/sql/cli.js sessions:clean' }, dependencies }, null, 2) + '\n');
cpSync(resolve(root, 'docs/despliegue-cpanel.md'), resolve(output, 'LEEME.md'));
for (const document of ['despliegue-cpanel.md', 'migracion-mariadb.md', 'importar-menu-pdf.md']) cpSync(resolve(root, 'docs', document), resolve(output, document));
console.log(`Paquete generado: ${output}`);
console.log('frontend -> public_html/app; backend -> ritual-api fuera de public_html. No incluye credenciales ni node_modules.');
