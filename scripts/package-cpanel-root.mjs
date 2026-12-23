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

const output = resolve(root, 'artifacts', `cpanel-root-${new Date().toISOString().replace(/[:.]/g, '-')}`);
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
  '',
  '<IfModule mod_headers.c>',
  '  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
  '  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"',
  '  Header always set Content-Security-Policy "default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\' https://fonts.googleapis.com; font-src \'self\' https://fonts.gstatic.com data:; img-src \'self\' data: blob: https://images.unsplash.com; connect-src \'self\'; worker-src \'self\'; manifest-src \'self\'; object-src \'none\'; base-uri \'self\'; frame-ancestors \'self\'; upgrade-insecure-requests"',
  '</IfModule>',
].join('\n') + '\n');
writeFileSync(resolve(output, 'LEEME.txt'), [
  'Frontend de producción para la raíz ritualcoffeelab.com/.',
  '',
  'Sube el CONTENIDO de frontend/ a public_html/.',
  'Este build usa el API del mismo dominio en /api/v1 para el menú y los tipos de café.',
  'Comprueba que el backend responda en https://ritualcoffeelab.com/api/v1 antes de publicar.',
  'No se incluye .htaccess para conservar la configuración Passenger del backend en cPanel.',
  'Integra htaccess-root-rules.txt en public_html/.htaccess conservando las directivas Passenger.',
].join('\n') + '\n');
console.log(`Frontend de producción listo: ${output}`);
