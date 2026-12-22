import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'apps/web/dist');
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
const manifest = JSON.parse(readFileSync(resolve(dist, 'manifest.webmanifest'), 'utf8'));
if (!html.includes('/assets/') || manifest.start_url !== '/' || manifest.scope !== '/') {
  throw new Error('El build no está configurado para la raíz del dominio.');
}

const output = resolve(root, 'artifacts', `cpanel-root-temporary-${new Date().toISOString().replace(/[:.]/g, '-')}`);
mkdirSync(output, { recursive: true });
cpSync(dist, resolve(output, 'frontend'), { recursive: true });
writeFileSync(resolve(output, 'htaccess-root-rules.txt'), [
  '# Integra estas reglas en public_html/.htaccess sin borrar las directivas Passenger de cPanel.',
  'Options -Indexes -MultiViews',
  'DirectoryIndex index.html',
  'RewriteEngine On',
  'RewriteRule ^api(?:/|$) - [L]',
  'RewriteCond %{REQUEST_FILENAME} -f [OR]',
  'RewriteCond %{REQUEST_FILENAME} -d',
  'RewriteRule ^ - [L]',
  'RewriteRule ^ index.html [L]',
].join('\n') + '\n');
writeFileSync(resolve(output, 'LEEME.txt'), [
  'Frontend temporal compilado para la raíz ritualcoffeelab.com/.',
  '',
  'Sube el CONTENIDO de frontend/ a public_html/.',
  'El menú muestra el aviso temporal; las demás páginas públicas están disponibles.',
  'Esta variante no llama a la API ni monta inicio de sesión o administración.',
  'El archivo .htaccess no se incluye para evitar sobrescribir la configuración Passenger existente.',
  'Integra htaccess-root-rules.txt en public_html/.htaccess conservando las directivas Passenger.',
].join('\n') + '\n');
console.log(`Frontend temporal raíz listo: ${output}`);
