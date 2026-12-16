import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
if (!html.includes('/app/assets/')) {
  throw new Error('El frontend no parece construido para public_html/app.');
}

const output = resolve(root, 'artifacts', `cpanel-temporary-${new Date().toISOString().replace(/[:.]/g, '-')}`);
const frontend = resolve(output, 'frontend');
mkdirSync(frontend, { recursive: true });
cpSync(resolve(root, 'apps/web/dist'), frontend, { recursive: true });
cpSync(resolve(root, 'deploy/cpanel/frontend.htaccess'), resolve(frontend, '.htaccess'));
writeFileSync(resolve(output, 'LEEME.txt'), [
  'Version temporal del frontend Ritual Coffee Lab.',
  '',
  'Sube el CONTENIDO de la carpeta frontend a public_html/app/.',
  'Incluye las páginas públicas; la carta muestra un aviso temporal.',
  'No inicia sesión ni realiza solicitudes a la API.',
  'Para publicar la aplicación completa, genera el paquete normal con package:cpanel.',
].join('\n') + '\n');
console.log(`Frontend temporal listo para subir: ${frontend}`);
