import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import type { IncomingMessage } from 'node:http';
import { SqlDatabase, insertRow, newId } from '../src/database/sql/database.js';
import { prepareSql } from '../src/database/sql/cli.js';
import { createSqlAdmin } from '../src/database/sql/admin.js';
import { importSqlMenu } from '../src/database/sql/menu.js';
import {
  transferMongo,
  type TransferSnapshot,
} from '../src/database/sql/transfer.js';
import { ritualPdfMenu } from '../src/database/menu-ritual-pdf.data.js';
import { AppModule } from '../src/app.module.js';
import { AuthSettings } from '../src/auth/auth-settings.service.js';
import { PasswordService } from '../src/auth/password.service.js';
import { configureHttpApp } from '../src/common/configure-http-app.js';
import { mountedApiUrl } from '../src/common/deployment.js';
import { testSqlDatabase } from './mariadb-test-connection.js';
import { Mongoose, Types } from 'mongoose';
import { modelDefinitions } from '../src/database/model-definitions.js';

describe('MariaDB 11.4 migration and HTTP contracts', () => {
  let db: SqlDatabase;
  let app: NestFastifyApplication | undefined;
  const run = newId();
  const ids = new Set<string>();
  const owned = (id: string) => {
    ids.add(id);
    return id;
  };
  const origin = 'https://ritualcoffeelab.com';
  const password = 'Test-only MariaDB password 123';
  const username = `a_${run}`;
  let cookie: string;
  let csrf: string;
  let adminId: string;
  const url = '/app/api/v1';
  const headers = () => ({ origin, cookie, 'x-csrf-token': csrf });
  const request = (
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    payload?: object,
    customHeaders = headers(),
  ) =>
    app!.inject({
      method,
      url: `${url}${path}`,
      headers: customHeaders,
      ...(payload ? { payload } : {}),
    });
  const slug = (value: string) => `${run}-${value}`;

  async function clean() {
    if (!ids.size) return;
    const values = [...ids];
    const marks = values.map(() => '?').join(',');
    for (const table of [
      'audit_logs',
      'invoices',
      'orders',
      'products',
      'coffee_types',
      'categories',
      'users',
    ])
      await db.execute(`DELETE FROM ${table} WHERE id IN (${marks})`, values);
  }
  beforeAll(async () => {
    db = testSqlDatabase();
    await prepareSql(db);
  }, 30000);
  afterAll(async () => {
    try {
      await clean();
    } finally {
      if (app) await app.close();
      else await db?.onModuleDestroy();
    }
  });

  describe('Transfer before activating the API', () => {
    const validators = new Mongoose();
    const models = Object.fromEntries(
      modelDefinitions.map((entry) => [
        entry.name,
        validators.model(entry.name, entry.schema),
      ]),
    );
    async function snapshot(): Promise<TransferSnapshot> {
      const user = new models.User({
        _id: new Types.ObjectId(owned(newId())),
        name: 'Migración María',
        username: `m_${run}`,
        email: `${run}@example.test`,
        passwordHash: await new PasswordService().hash(password),
        role: 'admin',
      });
      const category = new models.Category({
        _id: new Types.ObjectId(owned(newId())),
        name: 'Café ☕',
        slug: slug('migrated'),
      });
      const product = new models.Product({
        _id: new Types.ObjectId(owned(newId())),
        name: 'Café migrado',
        slug: slug('product'),
        categoryId: category._id,
        pricingType: 'fixed',
        price: '3.50',
        isVisible: true,
        variants: [],
        extras: [{ code: 'jarabe', name: 'Jarabe', price: '0.75' }],
      });
      const order = new models.Order({
        _id: new Types.ObjectId(owned(newId())),
        orderNumber: 101,
        createdBy: user._id,
        orderType: 'takeaway',
        subtotal: '3.50',
        total: '3.50',
        items: [
          {
            productId: product._id,
            productName: product.name,
            quantity: 1,
            unitPrice: '3.50',
            lineTotal: '3.50',
            selectedExtras: [
              {
                code: 'jarabe',
                name: 'Jarabe',
                quantity: 1,
                unitPrice: '0.75',
              },
            ],
          },
        ],
      });
      const invoice = new models.Invoice({
        _id: new Types.ObjectId(owned(newId())),
        orderId: order._id,
        invoiceNumber: 'TEST-101',
        issuedAt: new Date(),
        createdBy: user._id,
        subtotal: '3.50',
        total: '3.50',
        items: [
          {
            productId: product._id,
            description: product.name,
            quantity: 0.5,
            unitPrice: '7.00',
            subtotal: '3.50',
          },
        ],
      });
      return {
        users: [user.toObject()],
        categories: [category.toObject()],
        products: [product.toObject()],
        orders: [order.toObject()],
        invoices: [invoice.toObject()],
        sessions: [{ _id: new Types.ObjectId() }],
        coffee_types: [],
        audit_logs: [],
      };
    }
    afterEach(clean);
    it('simulates with zero writes, preserves IDs, hashes, decimals, references and historical items on apply', async () => {
      const source = await snapshot();
      expect((await transferMongo(db, source)).applied).toBe(false);
      expect(
        (
          await db.query<{ total: bigint }>(
            'SELECT COUNT(*) AS total FROM users',
          )
        )[0].total,
      ).toBe(0n);
      const result = await transferMongo(db, source, true);
      expect(result.skippedSessions).toBe(1);
      const [user] = await db.query<{ passwordHash: string }>(
        'SELECT passwordHash FROM users WHERE id=?',
        [String(source.users[0]._id)],
      );
      expect(user.passwordHash).toBe(source.users[0].passwordHash);
      expect(
        await new PasswordService().verify(user.passwordHash, password),
      ).toBe(true);
      const [product] = await db.query<{ price: string; categoryId: string }>(
        'SELECT price,categoryId FROM products WHERE id=?',
        [String(source.products[0]._id)],
      );
      expect(product.price).toBe('3.50');
      expect(product.categoryId).toBe(String(source.categories[0]._id));
      expect(
        (
          await db.query<{ quantity: string }>(
            'SELECT quantity FROM invoice_items WHERE invoiceId=?',
            [String(source.invoices[0]._id)],
          )
        )[0].quantity,
      ).toBe('0.500000000000');
      await expect(transferMongo(db, source, true)).rejects.toThrow(
        'destino vacío',
      );
    });
    it('rolls back the whole transfer on a duplicate unique key', async () => {
      const source = await snapshot();
      source.users.push({
        ...source.users[0],
        _id: new Types.ObjectId(owned(newId())),
        username: `n_${run}`,
      });
      await expect(transferMongo(db, source, true)).rejects.toThrow();
      expect(
        (
          await db.query<{ total: bigint }>(
            'SELECT COUNT(*) AS total FROM users',
          )
        )[0].total,
      ).toBe(0n);
    });
    it('rejects orphan references before writing', async () => {
      const source = await snapshot();
      source.products[0].categoryId = new Types.ObjectId();
      await expect(transferMongo(db, source, true)).rejects.toThrow('huérfana');
    });
  });

  describe('Public and protected endpoints on MariaDB', () => {
    beforeAll(async () => {
      const fixture = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(SqlDatabase)
        .useValue(db)
        .overrideProvider(AuthSettings)
        .useValue(
          new AuthSettings(
            new ConfigService({
              NODE_ENV: 'production',
              AUTH_ALLOWED_ORIGINS: origin,
            }),
          ),
        )
        .compile();
      app = fixture.createNestApplication<NestFastifyApplication>(
        new FastifyAdapter({
          rewriteUrl: (request: IncomingMessage) =>
            mountedApiUrl(request.url ?? '/', '/app/api'),
        }),
      );
      await configureHttpApp(app);
      await app.init();
      await app.getHttpAdapter().getInstance().ready();
      const admin = await createSqlAdmin(db, {
        name: 'Administrador de prueba',
        username,
        email: `a_${run}@example.test`,
        password,
      });
      adminId = owned(admin.id);
      const login = await request(
        'POST',
        '/auth/login',
        { username, password },
        { origin } as ReturnType<typeof headers>,
      );
      expect(login.statusCode).toBe(200);
      cookie = `__Host-ritual_session=${login.cookies.find((value) => value.name === '__Host-ritual_session')!.value}`;
      csrf = login.json().csrfToken;
      expect(String(login.headers['set-cookie'])).toContain('Secure');
      expect(String(login.headers['set-cookie'])).toContain('HttpOnly');
    });

    it('retains production sessions through the complete and stripped Passenger paths', async () => {
      expect((await request('GET', '/auth/me')).json().data.id).toBe(adminId);
      expect(
        (
          await app!.inject({
            method: 'GET',
            url: '/v1/auth/me',
            headers: { cookie },
          })
        ).statusCode,
      ).toBe(200);
    });
    it.each([
      '/barista/categories',
      '/barista/products',
      '/barista/coffee-types',
      '/admin/users',
    ])('rejects anonymous writes: %s', async (path) => {
      expect([401, 403]).toContain(
        (
          await request('POST', path, {}, { origin } as ReturnType<
            typeof headers
          >)
        ).statusCode,
      );
    });
    it('requires origin and CSRF for private writes', async () => {
      expect(
        (
          await request('POST', '/barista/categories', {}, {
            origin,
            cookie,
          } as ReturnType<typeof headers>)
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await request('POST', '/barista/categories', {}, {
            cookie,
            'x-csrf-token': csrf,
          } as ReturnType<typeof headers>)
        ).statusCode,
      ).toBe(403);
    });
    it('edits menu groups behind session, origin and CSRF, and serves them ordered', async () => {
      const original = (await request('GET', '/barista/menu-groups')).json()
        .data as Array<{
        id: string;
        name: string;
        description: string;
        sortOrder: number;
        productCount: number;
      }>;
      expect(original.map((group) => group.id).sort()).toEqual(
        ['brewing', 'cocktails', 'cold', 'food', 'hot'],
      );
      expect(original.every((group) => Number.isInteger(group.productCount))).toBe(true);
      const food = original.find((group) => group.id === 'food')!;
      const restore = () =>
        db.execute(
          'UPDATE menu_groups SET name=?,description=?,sortOrder=? WHERE id=?',
          [food.name, food.description, food.sortOrder, food.id],
        );
      try {
        const update = { name: 'Para comer ☕', description: 'Hecho en casa', sortOrder: 0 };
        expect(
          (
            await request('PUT', '/barista/menu-groups/food', update, {
              origin,
            } as ReturnType<typeof headers>)
          ).statusCode,
        ).toBeGreaterThanOrEqual(401);
        expect(
          (
            await request('PUT', '/barista/menu-groups/food', update, {
              origin,
              cookie,
            } as ReturnType<typeof headers>)
          ).statusCode,
        ).toBe(403);
        expect(
          (await request('PUT', '/barista/menu-groups/otro', update)).statusCode,
        ).toBe(404);
        expect(
          (
            await request('PUT', '/barista/menu-groups/food', {
              ...update,
              name: 'x',
            })
          ).statusCode,
        ).toBe(400);
        const saved = await request('PUT', '/barista/menu-groups/food', update);
        expect(saved.statusCode).toBe(200);
        expect(saved.json().data).toEqual({ id: 'food', ...update });
        const list = await request(
          'GET',
          '/menu/groups',
          undefined,
          {} as ReturnType<typeof headers>,
        );
        expect(list.statusCode).toBe(200);
        expect(list.json().data[0]).toEqual({ id: 'food', ...update });
        expect(Object.keys(list.json().data[0]).sort()).toEqual(
          ['description', 'id', 'name', 'sortOrder'],
        );
      } finally {
        await restore();
      }
    });
    it('creates UTF-8 categories, rejects duplicate slugs, and allowlists public responses', async () => {
      const body = { name: 'Café ☕ con piña', slug: slug('category') };
      const created = await request('POST', '/barista/categories', body);
      expect(created.statusCode).toBe(201);
      owned(created.json().data.id);
      expect(created.json().data.name).toBe(body.name);
      expect(
        (await request('POST', '/barista/categories', body)).statusCode,
      ).toBe(409);
      const list = await request(
        'GET',
        '/menu/categories',
        undefined,
        {} as ReturnType<typeof headers>,
      );
      const row = list
        .json()
        .data.find((entry: { slug: string }) => entry.slug === body.slug);
      expect(Object.keys(row).sort()).toEqual(
        ['id', 'name', 'slug', 'description', 'imageUrl'].sort(),
      );
    });
    it('creates, updates, toggles and deletes products without returning a false 404', async () => {
      const category = await request('POST', '/barista/categories', {
        name: 'Productos',
        slug: slug('products'),
      });
      owned(category.json().data.id);
      const created = await request('POST', '/barista/products', {
        name: `Producto ${run}`,
        category: category.json().data.id,
        menuGroup: 'cold',
        price: 3.5,
      });
      expect(created.statusCode).toBe(201);
      const product = created.json().data;
      owned(product.id);
      expect(product.price).toBe('3.50');
      expect(product.menuGroup).toBe('cold');
      expect(
        (
          await request('PUT', `/barista/products/${product.id}`, {
            price: 4.25,
          })
        ).json().data.price,
      ).toBe('4.25');
      const off = await request(
        'PATCH',
        `/barista/products/${product.id}/toggle-availability`,
        {},
      );
      expect(off.statusCode).toBe(200);
      expect(off.json().data.isAvailable).toBe(false);
      expect(
        (await request('GET', `/menu/products/${product.slug}`)).statusCode,
      ).toBe(404);
      expect(
        (
          await request(
            'PATCH',
            `/barista/products/${product.id}/toggle-availability`,
            {},
          )
        ).json().data.isAvailable,
      ).toBe(true);
      expect(
        (await request('GET', `/menu/products/${product.slug}`)).statusCode,
      ).toBe(200);
      expect(
        (await request('DELETE', `/barista/products/${product.id}`)).json(),
      ).toEqual({ success: true });
    });
    it('filters inactive categories, hidden and archived products, variants, and paginates consistently', async () => {
      const categoryId = owned(newId());
      await insertRow(db, 'categories', {
        id: categoryId,
        name: 'Variantes',
        slug: slug('variants'),
      });
      const productId = owned(newId());
      await insertRow(db, 'products', {
        id: productId,
        name: 'Variantes',
        slug: slug('variant-product'),
        categoryId,
        pricingType: 'variant',
        price: null,
        isVisible: true,
      });
      await insertRow(db, 'product_variants', {
        productId,
        code: 'small',
        name: 'Pequeño',
        price: '2.50',
        isAvailable: true,
      });
      await insertRow(db, 'product_variants', {
        productId,
        code: 'large',
        name: 'Grande',
        price: '4.00',
        isAvailable: false,
      });
      const list = await request(
        'GET',
        `/menu/products?category=${slug('variants')}&limit=1&page=1`,
      );
      expect(list.json().meta).toEqual({
        page: 1,
        limit: 1,
        total: 1,
        totalPages: 1,
      });
      expect(list.json().data[0].variants).toHaveLength(1);
      for (const field of ['isVisible', 'isArchived', 'isAvailable']) {
        const hidden = field === 'isArchived' ? 1 : 0;
        await db.execute(`UPDATE products SET ${field}=? WHERE id=?`, [
          hidden,
          productId,
        ]);
        expect(
          (await request('GET', `/menu/products/${slug('variant-product')}`))
            .statusCode,
        ).toBe(404);
        await db.execute(`UPDATE products SET ${field}=? WHERE id=?`, [
          1 - hidden,
          productId,
        ]);
      }
      await db.execute('UPDATE categories SET isActive=0 WHERE id=?', [
        categoryId,
      ]);
      expect(
        (await request('GET', `/menu/products/${slug('variant-product')}`))
          .statusCode,
      ).toBe(404);
    });
    it('maintains coffee type CUD and publication permissions and visibility', async () => {
      const created = await request('POST', '/barista/coffee-types', {
        name: 'Café Arábica',
        slug: slug('arabica'),
        classification: 'species',
        description: 'Descripción con ñ',
        isPublished: false,
      });
      expect(created.statusCode).toBe(201);
      const id = owned(created.json().data.id);
      expect(
        (await request('GET', '/coffee-types'))
          .json()
          .data.some((entry: { id: string }) => entry.id === id),
      ).toBe(false);
      expect(
        (await request('GET', '/barista/coffee-types'))
          .json()
          .data.some((entry: { id: string }) => entry.id === id),
      ).toBe(true);
      expect(
        (
          await request('PUT', `/barista/coffee-types/${id}`, {
            description: 'Actualizado',
          })
        ).statusCode,
      ).toBe(200);
      expect(
        (
          await request('PATCH', `/barista/coffee-types/${id}/publication`, {
            isPublished: true,
          })
        ).json().data.isPublished,
      ).toBe(true);
      expect(
        (await request('GET', '/coffee-types'))
          .json()
          .data.some((entry: { id: string }) => entry.id === id),
      ).toBe(true);
      expect(
        (await request('DELETE', `/barista/coffee-types/${id}`, {})).statusCode,
      ).toBe(200);
    });
    it('imports all PDF products once while preserving existing prices and availability', async () => {
      const source = {
        ...ritualPdfMenu,
        categories: ritualPdfMenu.categories.map((entry) => ({
          ...entry,
          name: `${run} ${entry.name}`,
          slug: slug(entry.slug),
        })),
        products: ritualPdfMenu.products.map((entry) => ({
          ...entry,
          name: `${run} ${entry.name}`,
          slug: slug(entry.slug),
          categorySlug: slug(entry.categorySlug),
          aliasNames: entry.aliasNames?.map((name) => `${run} ${name}`),
          aliasSlugs: entry.aliasSlugs?.map(slug),
        })),
      };
      expect((await importSqlMenu(db, source)).inserted.products).toBe(0);
      const first = await importSqlMenu(db, source, true);
      expect(first.inserted).toEqual({ categories: 4, products: 41 });
      for (const table of ['categories', 'products'])
        for (const row of await db.query<{ id: string }>(
          `SELECT id FROM ${table} WHERE slug LIKE ?`,
          [`${run}-%`],
        ))
          owned(row.id);
      await db.execute(
        'UPDATE products SET price=?,isAvailable=0 WHERE slug=?',
        ['9.99', source.products[0].slug],
      );
      expect((await importSqlMenu(db, source, true)).inserted).toEqual({
        categories: 0,
        products: 0,
      });
      const [row] = await db.query<{ price: string; isAvailable: number }>(
        'SELECT price,isAvailable FROM products WHERE slug=?',
        [source.products[0].slug],
      );
      expect(row.price).toBe('9.99');
      expect(row.isAvailable).toBe(0);
    });
    it('protects admin methods from baristas and revokes sessions on password and status changes', async () => {
      const created = await request('POST', '/admin/users', {
        name: 'Barista',
        username: `b_${run}`,
        email: `b_${run}@example.test`,
        password,
        role: 'barista',
      });
      expect(created.statusCode).toBe(201);
      const id = owned(created.json().data.id);
      const login = await request(
        'POST',
        '/auth/login',
        { username: `b_${run}`, password },
        { origin } as ReturnType<typeof headers>,
      );
      const otherCookie = `__Host-ritual_session=${login.cookies[0].value}`;
      expect(
        (
          await request('GET', '/admin/users', undefined, {
            cookie: otherCookie,
          } as ReturnType<typeof headers>)
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await request('PATCH', `/admin/users/${id}`, {
            password: `${password} changed`,
          })
        ).statusCode,
      ).toBe(200);
      expect(
        (
          await request('GET', '/auth/me', undefined, {
            cookie: otherCookie,
          } as ReturnType<typeof headers>)
        ).statusCode,
      ).toBe(401);
      expect(
        (
          await request('PATCH', `/admin/users/${id}/status`, {
            isActive: false,
          })
        ).statusCode,
      ).toBe(200);
      expect(
        (
          await request(
            'POST',
            '/auth/login',
            { username: `b_${run}`, password: `${password} changed` },
            { origin } as ReturnType<typeof headers>,
          )
        ).statusCode,
      ).toBe(401);
    });
    it('does not allow removing the last active admin and excludes password hashes from responses', async () => {
      expect(
        (
          await request('PATCH', `/admin/users/${adminId}/status`, {
            isActive: false,
          })
        ).statusCode,
      ).toBe(400);
      expect(
        (
          await request('PATCH', `/admin/users/${adminId}/role`, {
            role: 'barista',
          })
        ).statusCode,
      ).toBe(400);
      const list = await request('GET', '/admin/users');
      expect(JSON.stringify(list.json())).not.toContain('passwordHash');
    });
    it('serializes competing changes so two active administrators cannot both be disabled', async () => {
      const created = await request('POST', '/admin/users', {
        name: 'Segundo administrador',
        username: `c_${run}`,
        email: `c_${run}@example.test`,
        password,
        role: 'admin',
      });
      expect(created.statusCode).toBe(201);
      const otherId = owned(created.json().data.id);
      const service = app!.get(
        (await import('../src/users/users.service.js')).UsersService,
      );
      const results = await Promise.allSettled([
        service.updateStatus(adminId, false),
        service.updateStatus(otherId, false),
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      const [count] = await db.query<{ total: bigint }>(
        "SELECT COUNT(*) AS total FROM users WHERE role='admin' AND isActive=1",
      );
      expect(count.total).toBe(1n);
      // Restore only our fixture so following assertions can use the original account.
      await db.execute('UPDATE users SET isActive=1 WHERE id=?', [adminId]);
      await db.execute('UPDATE users SET isActive=0 WHERE id=?', [otherId]);
    });
    it('rejects expired sessions and performs logout with CSRF', async () => {
      const login = await request(
        'POST',
        '/auth/login',
        { username, password },
        { origin } as ReturnType<typeof headers>,
      );
      const token = login.cookies[0].value;
      await db.execute('UPDATE sessions SET expiresAt=? WHERE userId=?', [
        new Date(0),
        adminId,
      ]);
      expect(
        (
          await request('GET', '/auth/me', undefined, {
            cookie: `__Host-ritual_session=${token}`,
          } as ReturnType<typeof headers>)
        ).statusCode,
      ).toBe(401);
      const fresh = await request(
        'POST',
        '/auth/login',
        { username, password },
        { origin } as ReturnType<typeof headers>,
      );
      const freshHeaders = {
        origin,
        cookie: `__Host-ritual_session=${fresh.cookies[0].value}`,
        'x-csrf-token': fresh.json().csrfToken,
      };
      expect(
        (await request('POST', '/auth/logout', undefined, freshHeaders))
          .statusCode,
      ).toBe(204);
      expect(
        (await request('GET', '/auth/me', undefined, freshHeaders)).statusCode,
      ).toBe(401);
    });
  });
});
