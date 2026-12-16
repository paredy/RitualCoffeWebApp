import 'reflect-metadata';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createConnection } from 'mongoose';
import { fileURLToPath } from 'node:url';
import {
  Category,
  CategorySchema,
} from '../categories/schemas/category.schema.js';
import { Product, ProductSchema } from '../products/schemas/product.schema.js';
import { ritualPdfMenu } from './menu-ritual-pdf.data.js';
import {
  importMenu,
  localMenuConnection,
  MenuImportError,
  parseMenuImportArgs,
  validateMenuSource,
} from './menu-import.js';

async function main() {
  const mode = parseMenuImportArgs(process.argv.slice(2));
  if (mode === 'help') {
    console.log(
      'Importación del menú PDF: --validate (sin MongoDB), --dry-run (predeterminado, solo lectura), --apply (inserta faltantes).',
    );
    console.log(
      'Conserva los registros existentes; no actualiza, elimina ni reactiva. Los jarabes pendientes no se asignan.',
    );
    return;
  }
  await validateMenuSource(ritualPdfMenu);
  console.log(`Fuente: ${ritualPdfMenu.source}`);
  console.log(
    `${ritualPdfMenu.categories.length} categorías; ${ritualPdfMenu.products.length} productos; ${ritualPdfMenu.unassignedExtras.length} jarabes sin asignar.`,
  );
  if (mode === 'validate') {
    console.log('Validación correcta. No se abrió una conexión a MongoDB.');
    return;
  }
  await ConfigModule.forRoot({
    envFilePath: [
      fileURLToPath(new URL('../../.env', import.meta.url)),
      '.env',
    ],
  });
  const config = new ConfigService();
  const env = Object.fromEntries(
    [
      'NODE_ENV',
      'MONGO_HOST',
      'MONGO_PORT',
      'MONGO_DATABASE',
      'MONGO_USER',
      'MONGO_PASSWORD',
    ].map((key) => [key, config.get<string>(key)]),
  );
  const target = localMenuConnection(env);
  console.log(
    `Destino: ${target.host}:${target.port}/${target.database}. Modo: ${mode}.`,
  );
  const connection = createConnection(target.uri, {
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 10000,
  });
  try {
    await connection.asPromise();
    const models = {
      categories: connection.model(Category.name, CategorySchema),
      products: connection.model(Product.name, ProductSchema),
    };
    const preview = await importMenu(models, ritualPdfMenu);
    console.table(
      preview.plan.categories.map((entry) => ({
        categoría: entry.source.name,
        slug: entry.source.slug,
        acción: entry.action,
        coincidencias: entry.matches.map((row) => row.slug).join(', '),
        inactiva: entry.matches.some((row) => !row.isActive),
      })),
    );
    console.table(
      preview.plan.products.map((entry) => ({
        producto: entry.source.name,
        slug: entry.source.slug,
        acción: entry.action,
        precioPDF: entry.source.price,
        precioExistente: entry.matches
          .map((row) => row.price?.toString() ?? 'por variantes')
          .join(', '),
        coincidencias: entry.matches.map((row) => row.slug).join(', '),
      })),
    );
    const conflicts = [
      ...preview.plan.categories,
      ...preview.plan.products,
    ].filter((entry) => entry.action === 'conflict').length;
    console.log(
      `Plan: ${preview.plan.categories.filter((entry) => entry.action === 'insert').length} categorías nuevas; ${preview.plan.products.filter((entry) => entry.action === 'insert').length} productos nuevos; ${preview.plan.products.filter((entry) => entry.action === 'skip').length} productos conservados; ${conflicts} conflictos.`,
    );
    if (conflicts)
      throw new MenuImportError(
        'Resuelve las coincidencias ambiguas y vuelve a simular. No se escribió ningún documento.',
      );
    if (mode === 'dry-run') {
      console.log(
        'Simulación finalizada: cero escrituras. Usa --apply solo si el plan es correcto.',
      );
      return;
    }
    const result = await importMenu(models, ritualPdfMenu, {
      apply: true,
      onInserted: (collection, slug) =>
        console.log(`INSERTADO ${collection}: ${slug}`),
    });
    console.log(
      `Finalizado: ${result.insertedCategories.length} categorías y ${result.insertedProducts.length} productos insertados; ${result.concurrentSkips.length} coincidencias concurrentes conservadas.`,
    );
    console.log(
      'No se actualizaron ni eliminaron documentos existentes. Los jarabes no se asignaron.',
    );
  } finally {
    await connection.close();
  }
}

try {
  await main();
} catch (error) {
  console.error(
    error instanceof MenuImportError
      ? error.message
      : 'No se completó la importación. Revisa MongoDB, credenciales, permisos y validaciones.',
  );
  console.error(
    'Si una aplicación se interrumpió, puede haber inserciones parciales: no se borran ni revierten automáticamente. Vuelve a simular.',
  );
  process.exitCode = 1;
}
