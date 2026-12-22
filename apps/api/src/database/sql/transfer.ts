import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { createConnection, Mongoose, Types } from 'mongoose';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { modelDefinitions } from '../model-definitions.js';
import { mongoOptions } from '../mongo-options.js';
import { cliDatabase } from './cli.js';
import { applicationTables } from './schema.js';
import { menuGroupForCategorySlug } from '../../products/menu-group.js';
import {
  decimalText,
  insertRow,
  newId,
  type SqlDatabase,
  type SqlExecutor,
} from './database.js';

export type TransferDocument = Record<string, unknown> & { _id: unknown };
export type TransferSnapshot = Record<string, TransferDocument[]>;
const id = (value: unknown): string | null => {
  if (value == null) return null;
  if (!(value instanceof Types.ObjectId) && typeof value !== 'string')
    throw new Error('Referencia MongoDB inválida');
  const result = value instanceof Types.ObjectId ? value.toHexString() : value;
  if (!/^[a-f0-9]{24}$/.test(result))
    throw new Error('Referencia MongoDB inválida');
  return result;
};
function money(value: unknown, scale = 2): string {
  return decimalText(
    value instanceof Types.Decimal128 ? value.toString() : String(value),
    scale,
  );
}
function row(
  source: Record<string, unknown>,
  fields: readonly string[],
  options: {
    money?: readonly string[];
    json?: readonly string[];
    references?: readonly string[];
  } = {},
) {
  return Object.fromEntries(
    fields.map((field) => {
      const value = source[field];
      if (options.money?.includes(field))
        return [field, value == null ? null : money(value)];
      if (options.json?.includes(field))
        return [field, value == null ? null : JSON.stringify(value)];
      if (options.references?.includes(field)) return [field, id(value)];
      return [field, value];
    }),
  );
}
const dates = ['createdAt', 'updatedAt'];

export async function readMongoSnapshot(
  uri: string,
  dbName: string,
): Promise<TransferSnapshot> {
  const connection = createConnection(uri, {
    dbName,
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 10000,
  });
  try {
    await connection.asPromise();
    const snapshot: TransferSnapshot = {};
    // Snapshot consistency across collections requires an application maintenance window.
    for (const definition of modelDefinitions) {
      const model = connection.model(definition.name, definition.schema);
      snapshot[model.collection.name] = (await model.collection
        .find({})
        .toArray()) as TransferDocument[];
    }
    return snapshot;
  } finally {
    await connection.close();
  }
}

export async function validateSnapshot(snapshot: TransferSnapshot) {
  const validation = new Mongoose();
  validation.set('autoCreate', false);
  validation.set('autoIndex', false);
  for (const definition of modelDefinitions) {
    if (definition.name === 'Session') continue; // Sessions are intentionally invalidated.
    const model = validation.model(definition.name, definition.schema);
    for (const source of snapshot[model.collection.name] ?? []) {
      id(source._id);
      const unknown = Object.keys(source).filter(
        (key) => key !== '__v' && !model.schema.path(key),
      );
      if (unknown.length)
        throw new Error(
          `Hay campos sin mapear en ${model.collection.name}; revisa la transferencia antes de continuar`,
        );
      await new model(source).validate();
    }
  }
  const sets = Object.fromEntries(
    ['users', 'categories', 'products', 'orders'].map((table) => [
      table,
      new Set((snapshot[table] ?? []).map((doc) => id(doc._id))),
    ]),
  );
  const requireReference = (
    value: unknown,
    table: string,
    nullable = false,
  ) => {
    const key = id(value);
    if ((!nullable || key !== null) && !sets[table].has(key))
      throw new Error(`Referencia huérfana: ${table}`);
  };
  for (const product of snapshot.products ?? [])
    requireReference(product.categoryId, 'categories');
  for (const order of snapshot.orders ?? []) {
    requireReference(order.createdBy, 'users');
    requireReference(order.cancelledBy, 'users', true);
    for (const item of (order.items ?? []) as Record<string, unknown>[])
      requireReference(item.productId, 'products');
  }
  for (const invoice of snapshot.invoices ?? []) {
    requireReference(invoice.createdBy, 'users');
    requireReference(invoice.orderId, 'orders', true);
    for (const item of (invoice.items ?? []) as Record<string, unknown>[])
      requireReference(item.productId, 'products', true);
  }
  for (const audit of snapshot.audit_logs ?? [])
    requireReference(audit.actorUserId, 'users', true);
}

async function writeSnapshot(
  connection: SqlExecutor,
  source: TransferSnapshot,
) {
  for (const user of source.users ?? [])
    await insertRow(connection, 'users', {
      id: id(user._id),
      ...row(user, [
        'name',
        'username',
        'email',
        'passwordHash',
        'role',
        'isActive',
        'lastLoginAt',
        ...dates,
      ]),
    });
  for (const category of source.categories ?? [])
    await insertRow(connection, 'categories', {
      id: id(category._id),
      ...row(category, [
        'name',
        'slug',
        'description',
        'imageUrl',
        'sortOrder',
        'isActive',
        ...dates,
      ]),
    });
  const categorySlugs = new Map(
    (source.categories ?? []).map((category) => [
      id(category._id) ?? '',
      String(category.slug ?? ''),
    ]),
  );
  for (const product of source.products ?? []) {
    const productId = id(product._id);
    const categoryId = id(product.categoryId);
    await insertRow(connection, 'products', {
      id: productId,
      menuGroup: menuGroupForCategorySlug(
        categoryId ? (categorySlugs.get(categoryId) ?? '') : '',
      ),
      ...row(
        product,
        [
          'name',
          'slug',
          'description',
          'categoryId',
          'pricingType',
          'price',
          'imageUrl',
          'origin',
          'roastLevel',
          'tastingNotes',
          'extractionMethod',
          'temperature',
          'allergens',
          'isSpecialty',
          'isAvailable',
          'isVisible',
          'isArchived',
          'sortOrder',
          ...dates,
        ],
        {
          money: ['price'],
          json: ['tastingNotes', 'allergens'],
          references: ['categoryId'],
        },
      ),
    });
    for (const variant of (product.variants ?? []) as Record<string, unknown>[])
      await insertRow(connection, 'product_variants', {
        productId,
        ...row(variant, ['code', 'name', 'price', 'isAvailable', 'sortOrder'], {
          money: ['price'],
        }),
      });
    for (const [position, extra] of (
      (product.extras ?? []) as Record<string, unknown>[]
    ).entries())
      await insertRow(connection, 'product_extras', {
        productId,
        position,
        ...row(extra, ['code', 'name', 'price', 'isAvailable', 'maxQuantity'], {
          money: ['price'],
        }),
      });
  }
  for (const type of source.coffee_types ?? [])
    await insertRow(connection, 'coffee_types', {
      id: id(type._id),
      ...row(
        type,
        [
          'name',
          'slug',
          'classification',
          'scientificName',
          'description',
          'origin',
          'flavorNotes',
          'imageUrl',
          'isPublished',
          'sortOrder',
          ...dates,
        ],
        { json: ['flavorNotes'] },
      ),
    });
  for (const order of source.orders ?? []) {
    const orderId = id(order._id);
    await insertRow(connection, 'orders', {
      id: orderId,
      ...row(
        order,
        [
          'orderNumber',
          'createdBy',
          'orderType',
          'tableNumber',
          'customerName',
          'subtotal',
          'discount',
          'total',
          'status',
          'notes',
          'cancelReason',
          'cancelledBy',
          'cancelledAt',
          'deliveredAt',
          ...dates,
        ],
        {
          money: ['subtotal', 'discount', 'total'],
          references: ['createdBy', 'cancelledBy'],
        },
      ),
    });
    for (const [position, item] of (
      (order.items ?? []) as Record<string, unknown>[]
    ).entries()) {
      const itemId = newId();
      await insertRow(connection, 'order_items', {
        id: itemId,
        orderId,
        position,
        ...row(
          item,
          [
            'productId',
            'productName',
            'variantCode',
            'variantName',
            'quantity',
            'unitPrice',
            'lineTotal',
            'notes',
          ],
          { money: ['unitPrice', 'lineTotal'], references: ['productId'] },
        ),
      });
      for (const [extraPosition, extra] of (
        (item.selectedExtras ?? []) as Record<string, unknown>[]
      ).entries())
        await insertRow(connection, 'order_item_extras', {
          itemId,
          position: extraPosition,
          ...row(extra, ['code', 'name', 'unitPrice', 'quantity'], {
            money: ['unitPrice'],
          }),
        });
    }
  }
  for (const invoice of source.invoices ?? []) {
    const invoiceId = id(invoice._id);
    await insertRow(connection, 'invoices', {
      id: invoiceId,
      ...row(
        invoice,
        [
          'orderId',
          'invoiceNumber',
          'issuedAt',
          'customer',
          'subtotal',
          'discount',
          'tax',
          'total',
          'currency',
          'paymentMethod',
          'status',
          'notes',
          'createdBy',
          ...dates,
        ],
        {
          money: ['subtotal', 'discount', 'tax', 'total'],
          json: ['customer'],
          references: ['orderId', 'createdBy'],
        },
      ),
    });
    for (const [position, item] of (
      (invoice.items ?? []) as Record<string, unknown>[]
    ).entries())
      await insertRow(connection, 'invoice_items', {
        id: newId(),
        invoiceId,
        position,
        quantity: money(item.quantity, 12),
        ...row(item, ['productId', 'description', 'unitPrice', 'subtotal'], {
          money: ['unitPrice', 'subtotal'],
          references: ['productId'],
        }),
      });
  }
  for (const audit of source.audit_logs ?? [])
    await insertRow(connection, 'audit_logs', {
      id: id(audit._id),
      ...row(
        audit,
        [
          'actorUserId',
          'action',
          'entityType',
          'entityId',
          'changes',
          'metadata',
          'createdAt',
        ],
        {
          references: ['actorUserId', 'entityId'],
          json: ['changes', 'metadata'],
        },
      ),
    });
}

export async function transferMongo(
  db: SqlDatabase,
  snapshot: TransferSnapshot,
  apply = false,
) {
  await validateSnapshot(snapshot);
  const counts = Object.fromEntries(
    Object.entries(snapshot)
      .filter(([table]) => table !== 'sessions')
      .map(([table, docs]) => [table, docs.length]),
  );
  return db.transaction(async (connection) => {
    if (apply)
      await connection.query(
        "SELECT name FROM app_locks WHERE name='admin-policy' FOR UPDATE",
      );
    for (const table of applicationTables) {
      const [count] = await connection.query<{ total: bigint }>(
        `SELECT COUNT(*) AS total FROM ${table}`,
      );
      if (count.total !== 0n)
        throw new Error(
          'La transferencia requiere un destino vacío; no se sobrescriben datos',
        );
    }
    // Dry-run only reads. Applying validates SQL constraints in one transaction;
    // any failure rolls back the complete transfer, never the MongoDB source.
    if (apply) await writeSnapshot(connection, snapshot);
    return {
      counts,
      skippedSessions: snapshot.sessions?.length ?? 0,
      applied: apply,
    };
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  let db: SqlDatabase | undefined;
  try {
    const args = process.argv.slice(2).filter((arg) => arg !== '--');
    if (
      args.length > 1 ||
      args.some((arg) => !['--apply', '--dry-run'].includes(arg))
    )
      throw new Error('Argumentos inválidos');
    if (process.env.NODE_ENV === 'production')
      throw new Error(
        'Ejecuta la transferencia desde un entorno controlado fuera del proceso de producción',
      );
    db = await cliDatabase();
    const config = new ConfigService();
    const mongo = mongoOptions(config);
    const snapshot = await readMongoSnapshot(mongo.uri, mongo.dbName);
    console.log(await transferMongo(db, snapshot, args[0] === '--apply'));
    console.log(
      'MongoDB no se modificó. Las sesiones no se transfieren: debes iniciar sesión otra vez.',
    );
  } catch {
    console.error(
      'Transferencia cancelada. Revisa configuración, validaciones y que el destino esté vacío; no se modificó MongoDB.',
    );
    process.exitCode = 1;
  } finally {
    await db?.onModuleDestroy();
  }
}
