import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { createConnection, Types, type Connection, type Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module.js';
import { configureHttpApp } from '../src/common/configure-http-app.js';
import { AuthSettings } from '../src/auth/auth-settings.service.js';
import { PasswordService } from '../src/auth/password.service.js';
import { User } from '../src/users/schemas/user.schema.js';
import { Session } from '../src/auth/schemas/session.schema.js';
import { Category } from '../src/categories/schemas/category.schema.js';
import { Product } from '../src/products/schemas/product.schema.js';
import { testMongoUri } from './mongo-test-connection.js';

describe('Escritura protegida del catálogo', () => {
  let app: NestFastifyApplication | undefined;
  let connection: Connection | undefined;
  let users: Model<User>;
  let sessions: Model<Session>;
  let categories: Model<Category>;
  let products: Model<Product>;
  const run = randomUUID();
  const origin = 'http://localhost:5173';
  const configValues: Record<string, string> = {
    NODE_ENV: 'test',
    AUTH_ALLOWED_ORIGINS: origin,
  };
  const settings = new AuthSettings({
    get: (key: string) => configValues[key],
  } as unknown as ConfigService);
  const userIds: Types.ObjectId[] = [];
  const slugs = new Set<string>();
  const credentials = new Map<string, { cookie: string; csrf: string }>();
  let serial = 0;

  function body(extra: Record<string, unknown> = {}) {
    const data = {
      name: 'Categoría de prueba',
      slug: `category-${run}-${serial++}`,
      ...extra,
    };
    if (typeof data.slug === 'string' && data.slug.toLowerCase().includes(run))
      slugs.add(data.slug.trim().toLowerCase());
    return data;
  }
  function headers(role = 'barista') {
    const auth = credentials.get(role)!;
    return { origin, cookie: auth.cookie, 'x-csrf-token': auth.csrf };
  }
  function create(
    payload: Record<string, unknown>,
    extra: Record<string, string> = {},
  ) {
    return app!.inject({
      method: 'POST',
      url: '/api/v1/barista/categories',
      headers: { ...headers(), ...extra },
      payload,
    });
  }

  beforeAll(async () => {
    connection = createConnection(testMongoUri(), {
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 5000,
    });
    await connection.asPromise();
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getConnectionToken())
      .useValue(connection)
      .overrideProvider(AuthSettings)
      .useValue(settings)
      .compile();
    app = fixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    await configureHttpApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    users = app.get(getModelToken(User.name));
    sessions = app.get(getModelToken(Session.name));
    categories = app.get(getModelToken(Category.name));
    products = app.get(getModelToken(Product.name));
    for (const model of [users, sessions, categories, products]) {
      await model.createCollection();
      await model.createIndexes();
    }
    const password = 'Test-only category password 123';
    const passwordHash = await new PasswordService().hash(password);
    for (const role of ['admin', 'barista'] as const) {
      const id = new Types.ObjectId();
      userIds.push(id);
      const username = `${role}_${id.toHexString().slice(-18)}`;
      await users.create({
        _id: id,
        name: 'Prueba de categorías',
        username,
        email: `${id.toHexString()}@example.test`,
        role,
        passwordHash,
      });
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        headers: { origin },
        payload: { username, password },
      });
      expect(response.statusCode).toBe(200);
      const token = response.cookies.find(
        (cookie) => cookie.name === settings.cookieName,
      )!.value;
      credentials.set(role, {
        cookie: `${settings.cookieName}=${token}`,
        csrf: response.json().csrfToken,
      });
    }
    // Keep an old cookie/token pair to verify logout revokes product access too.
    credentials.set('revoked', credentials.get('barista')!);
    const logout = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: headers('barista'),
      payload: {},
    });
    expect(logout.statusCode).toBe(204);
    const barista = await users.findById(userIds[1]).lean();
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      headers: { origin },
      payload: { username: barista!.username, password },
    });
    expect(login.statusCode).toBe(200);
    credentials.set('barista', {
      cookie: `${settings.cookieName}=${login.cookies.find((cookie) => cookie.name === settings.cookieName)!.value}`,
      csrf: login.json().csrfToken,
    });
  }, 30000);

  afterAll(async () => {
    try {
      if (categories) {
        const owned = await categories
          .find({ slug: { $in: [...slugs] } })
          .select({ _id: 1 })
          .lean();
        const ids = owned.map((category) => category._id);
        if (products) await products.deleteMany({ categoryId: { $in: ids } });
        await categories.deleteMany({ _id: { $in: ids } });
      }
      if (sessions) await sessions.deleteMany({ userId: { $in: userIds } });
      if (users) await users.deleteMany({ _id: { $in: userIds } });
    } finally {
      if (app) await app.close();
      if (connection) await connection.close();
    }
  });

  it.each(['admin', 'barista'])(
    'permite crear a %s con sesión y CSRF',
    async (role) => {
      const payload = body();
      const response = await app!.inject({
        method: 'POST',
        url: '/api/v1/barista/categories',
        headers: headers(role),
        payload,
      });
      expect(response.statusCode).toBe(201);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.json().data).toEqual({
        id: expect.stringMatching(/^[a-f0-9]{24}$/),
        name: payload.name,
        slug: payload.slug,
        description: '',
        imageUrl: null,
        sortOrder: 0,
        isActive: true,
      });
      const stored = await categories.findById(response.json().data.id).lean();
      expect(stored?.name).toBe(payload.name);
      expect(stored).toHaveProperty('createdAt', expect.any(Date));
      expect(stored).toHaveProperty('updatedAt', expect.any(Date));
      const publicList = await app!.inject({
        method: 'GET',
        url: '/api/v1/menu/categories',
      });
      expect(
        publicList
          .json()
          .data.some(
            (category: { slug: string }) => category.slug === payload.slug,
          ),
      ).toBe(true);
    },
  );

  it('crea categorías inactivas sin devolver un falso 404 y no las publica', async () => {
    const payload = body({
      isActive: false,
      sortOrder: 3,
      description: ' Descripción ',
      imageUrl: '/images/category.jpg',
    });
    const response = await create(payload);
    expect(response.statusCode).toBe(201);
    expect(response.json().data).toMatchObject({
      slug: payload.slug,
      isActive: false,
      sortOrder: 3,
      description: 'Descripción',
      imageUrl: '/images/category.jpg',
    });
    const publicList = await app!.inject({
      method: 'GET',
      url: '/api/v1/menu/categories',
    });
    expect(
      publicList
        .json()
        .data.some(
          (category: { slug: string }) => category.slug === payload.slug,
        ),
    ).toBe(false);
  });

  it('resuelve duplicados normalizados mediante el índice único y devuelve 409', async () => {
    const payload = body();
    expect((await create(payload)).statusCode).toBe(201);
    const duplicate = await create({
      ...payload,
      slug: ` ${payload.slug.toUpperCase()} `,
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().message).toBe(
      'Ya existe una categoría con ese slug',
    );
    expect(await categories.countDocuments({ slug: payload.slug })).toBe(1);
  });

  it('mantiene la unicidad bajo solicitudes simultáneas', async () => {
    const payload = body();
    const responses = await Promise.all([create(payload), create(payload)]);
    expect(
      responses
        .map((response) => response.statusCode)
        .sort((left, right) => left - right),
    ).toEqual([201, 409]);
    expect(await categories.countDocuments({ slug: payload.slug })).toBe(1);
  });

  it('rechaza solicitudes sin sesión y no crea documentos', async () => {
    const payload = body();
    const response = await app!.inject({
      method: 'POST',
      url: '/api/v1/barista/categories',
      headers: { origin },
      payload,
    });
    expect(response.statusCode).toBe(401);
    expect(await categories.countDocuments({ slug: payload.slug })).toBe(0);
  });

  it.each(['missing-csrf', 'wrong-csrf', 'missing-origin', 'wrong-origin'])(
    'rechaza %s sin escribir',
    async (scenario) => {
      const payload = body();
      const authHeaders: Record<string, string> = { ...headers() };
      if (scenario === 'missing-csrf') delete authHeaders['x-csrf-token'];
      if (scenario === 'wrong-csrf')
        authHeaders['x-csrf-token'] = 'a'.repeat(43);
      if (scenario === 'missing-origin') delete authHeaders.origin;
      if (scenario === 'wrong-origin')
        authHeaders.origin = 'https://evil.example';
      const response = await app!.inject({
        method: 'POST',
        url: '/api/v1/barista/categories',
        headers: authHeaders,
        payload,
      });
      expect(response.statusCode).toBe(403);
      expect(await categories.countDocuments({ slug: payload.slug })).toBe(0);
    },
  );

  it.each([
    { name: 'A' },
    { name: ' ' },
    { slug: 'bad slug' },
    { description: 'a'.repeat(501) },
    { sortOrder: -1 },
    { sortOrder: 1.5 },
    { sortOrder: '2' },
    { isActive: 'true' },
    { isActive: null },
    { extra: true },
  ])('valida el cuerpo sin escribir: %j', async (invalid) => {
    const payload = body(invalid);
    const response = await create(payload);
    expect(response.statusCode).toBe(400);
    expect(await categories.countDocuments({ slug: payload.slug })).toBe(0);
  });

  it('rechaza parámetros desconocidos aunque la sesión sea válida', async () => {
    const response = await app!.inject({
      method: 'POST',
      url: '/api/v1/barista/categories?override=true',
      headers: headers(),
      payload: body(),
    });
    expect(response.statusCode).toBe(400);
  });

  describe.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
    'Productos: %s',
    (method) => {
      async function operation() {
        const category = await categories.create(body());
        const product =
          method === 'POST'
            ? null
            : await products.create({
                name: 'Producto de prueba',
                slug: `product-${run}-${serial++}`,
                categoryId: category._id,
                pricingType: 'fixed',
                price: Types.Decimal128.fromString('3.50'),
                isVisible: true,
                isAvailable: method !== 'PATCH',
              });
        return {
          categoryId: category._id,
          productId: product?._id,
          request: {
            method,
            url:
              '/api/v1/barista/products' +
              (product ? `/${product._id.toHexString()}` : '') +
              (method === 'PATCH' ? '/toggle-availability' : ''),
            payload:
              method === 'POST'
                ? {
                    name: `Producto ${run} ${serial++}`,
                    category: category.slug,
                    price: 3.5,
                  }
                : method === 'PUT'
                  ? { name: 'Producto actualizado', price: 4 }
                  : {},
          },
        };
      }

      it.each(['admin', 'barista'])(
        'permite a %s con sesión y CSRF',
        async (role) => {
          const fixture = await operation();
          const response = await app!.inject({
            ...fixture.request,
            headers: headers(role),
          });
          expect(response.statusCode).toBe(method === 'POST' ? 201 : 200);
          expect(response.headers['cache-control']).toBe('no-store');
          const stored = await products
            .find({ categoryId: fixture.categoryId })
            .lean();
          if (method === 'DELETE') {
            expect(response.json()).toEqual({ success: true });
            expect(stored).toHaveLength(0);
          } else {
            expect(stored).toHaveLength(1);
            expect(response.json().data.id).toBe(stored[0]._id.toHexString());
            if (method === 'PUT') {
              expect(stored[0].name).toBe('Producto actualizado');
              expect(stored[0].price?.toString()).toBe('4.00');
            }
            if (method === 'PATCH') expect(stored[0].isAvailable).toBe(true);
            if (method === 'POST')
              expect(stored[0].name).toBe(fixture.request.payload.name);
          }
        },
      );

      it.each([
        ['missing-session', 401],
        ['wrong-session', 401],
        ['revoked-session', 401],
        ['missing-csrf', 403],
        ['wrong-csrf', 403],
        ['other-session-csrf', 403],
        ['missing-origin', 403],
        ['wrong-origin', 403],
      ] as const)(
        'rechaza %s sin modificar MongoDB',
        async (scenario, status) => {
          const fixture = await operation();
          const before = JSON.stringify(
            await products.find({ categoryId: fixture.categoryId }).lean(),
          );
          const authHeaders: Record<string, string> = { ...headers() };
          if (scenario === 'missing-session') delete authHeaders.cookie;
          if (scenario === 'wrong-session')
            authHeaders.cookie = `${settings.cookieName}=${'a'.repeat(43)}`;
          if (scenario === 'revoked-session')
            Object.assign(authHeaders, headers('revoked'));
          if (scenario === 'missing-csrf') delete authHeaders['x-csrf-token'];
          if (scenario === 'wrong-csrf')
            authHeaders['x-csrf-token'] = 'a'.repeat(43);
          if (scenario === 'other-session-csrf')
            authHeaders['x-csrf-token'] = credentials.get('admin')!.csrf;
          if (scenario === 'missing-origin') delete authHeaders.origin;
          if (scenario === 'wrong-origin')
            authHeaders.origin = 'https://evil.example';
          const response = await app!.inject({
            ...fixture.request,
            headers: authHeaders,
          });
          expect(response.statusCode).toBe(status);
          expect(
            JSON.stringify(
              await products.find({ categoryId: fixture.categoryId }).lean(),
            ),
          ).toBe(before);
        },
      );
    },
  );

  it.each(['POST', 'PUT', 'PATCH'] as const)(
    '%s devuelve el producto no disponible y permite reactivarlo sin publicarlo antes',
    async (method) => {
      const category = await categories.create(body());
      const existing =
        method === 'POST'
          ? null
          : await products.create({
              name: 'Producto de disponibilidad',
              slug: `availability-${run}-${serial++}`,
              categoryId: category._id,
              pricingType: 'fixed',
              price: Types.Decimal128.fromString('3.50'),
              isVisible: true,
              isAvailable: true,
            });
      const response = await app!.inject({
        method,
        url:
          '/api/v1/barista/products' +
          (existing ? `/${existing._id.toHexString()}` : '') +
          (method === 'PATCH' ? '/toggle-availability' : ''),
        headers: headers(),
        payload:
          method === 'POST'
            ? {
                name: `No disponible ${run} ${serial++}`,
                category: category.slug,
                price: 3.5,
                isAvailable: false,
              }
            : method === 'PUT'
              ? { isAvailable: false }
              : {},
      });
      expect(response.statusCode).toBe(method === 'POST' ? 201 : 200);
      const data = response.json().data as { id: string; slug: string };
      expect(response.json().data).toMatchObject({
        isAvailable: false,
        category: { id: category._id.toHexString(), slug: category.slug },
        price: '3.50',
      });
      for (const field of [
        '_id',
        'categoryId',
        'isVisible',
        'isArchived',
        'createdAt',
        'updatedAt',
      ]) {
        expect(response.json().data).not.toHaveProperty(field);
      }
      expect((await products.findById(data.id).lean())?.isAvailable).toBe(
        false,
      );
      const publicDetail = await app!.inject({
        method: 'GET',
        url: `/api/v1/menu/products/${data.slug}`,
      });
      expect(publicDetail.statusCode).toBe(404);
      const publicList = await app!.inject({
        method: 'GET',
        url: `/api/v1/menu/products?category=${category.slug}`,
      });
      expect(publicList.statusCode).toBe(200);
      expect(publicList.json()).toMatchObject({ data: [], meta: { total: 0 } });

      const updateWhileUnavailable = await app!.inject({
        method: 'PUT',
        url: `/api/v1/barista/products/${data.id}`,
        headers: headers(),
        payload: { description: 'Editado mientras está desactivado' },
      });
      expect(updateWhileUnavailable.statusCode).toBe(200);
      expect(updateWhileUnavailable.json().data).toMatchObject({
        isAvailable: false,
        description: 'Editado mientras está desactivado',
      });
      const reactivated = await app!.inject({
        method: 'PATCH',
        url: `/api/v1/barista/products/${data.id}/toggle-availability`,
        headers: headers(),
        payload: {},
      });
      expect(reactivated.statusCode).toBe(200);
      expect(reactivated.json().data).toMatchObject({
        id: data.id,
        isAvailable: true,
      });
      expect((await products.findById(data.id).lean())?.isAvailable).toBe(true);
      const visibleAgain = await app!.inject({
        method: 'GET',
        url: `/api/v1/menu/products/${data.slug}`,
      });
      expect(visibleAgain.statusCode).toBe(200);
      const listAgain = await app!.inject({
        method: 'GET',
        url: `/api/v1/menu/products?category=${category.slug}`,
      });
      expect(
        listAgain.json().data.map((item: { id: string }) => item.id),
      ).toEqual([data.id]);
    },
  );

  it('devuelve el producto creado con categoría inactiva sin publicarlo', async () => {
    const category = await categories.create(body({ isActive: false }));
    const response = await app!.inject({
      method: 'POST',
      url: '/api/v1/barista/products',
      headers: headers(),
      payload: {
        name: `Categoría inactiva ${run} ${serial++}`,
        category: category.slug,
        price: 3.5,
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().data.category.id).toBe(category._id.toHexString());
    const detail = await app!.inject({
      method: 'GET',
      url: `/api/v1/menu/products/${response.json().data.slug}`,
    });
    expect(detail.statusCode).toBe(404);
  });

  it.each([{ isVisible: false }, { isArchived: true }])(
    'devuelve la actualización de un producto no público: %j',
    async (flags) => {
      const category = await categories.create(body());
      const product = await products.create({
        name: 'Producto no público',
        slug: `hidden-${run}-${serial++}`,
        categoryId: category._id,
        pricingType: 'fixed',
        price: Types.Decimal128.fromString('3.50'),
        isVisible: true,
        ...flags,
      });
      const response = await app!.inject({
        method: 'PUT',
        url: `/api/v1/barista/products/${product._id.toHexString()}`,
        headers: headers(),
        payload: { description: 'Actualizado' },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json().data).toMatchObject({
        id: product._id.toHexString(),
        description: 'Actualizado',
      });
      const detail = await app!.inject({
        method: 'GET',
        url: `/api/v1/menu/products/${product.slug}`,
      });
      expect(detail.statusCode).toBe(404);
    },
  );

  it.each(['PUT', 'PATCH'] as const)(
    '%s conserva 404 para productos inexistentes',
    async (method) => {
      const response = await app!.inject({
        method,
        url:
          `/api/v1/barista/products/${new Types.ObjectId().toHexString()}` +
          (method === 'PATCH' ? '/toggle-availability' : ''),
        headers: headers(),
        payload: method === 'PUT' ? { price: 4 } : {},
      });
      expect(response.statusCode).toBe(404);
    },
  );

  it('permite crear una categoría y usarla para un producto mediante HTTP real', async () => {
    await app!.listen(0, '127.0.0.1');
    const base = await app!.getUrl();
    const payload = body();
    const response = await fetch(`${base}/api/v1/barista/categories`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(response.status).toBe(201);
    const created = (await response.json()) as {
      data: { id: string; slug: string };
    };
    const product = await fetch(`${base}/api/v1/barista/products`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Producto ${run}`,
        category: created.data.slug,
        price: 3.5,
      }),
    });
    expect(product.status).toBe(201);
    const createdProduct = (await product.json()) as {
      data: { id: string; slug: string; category: { id: string } };
    };
    expect(createdProduct.data.category.id).toBe(created.data.id);
    for (const isAvailable of [false, true]) {
      const toggled = await fetch(
        `${base}/api/v1/barista/products/${createdProduct.data.id}/toggle-availability`,
        {
          method: 'PATCH',
          headers: { ...headers(), 'Content-Type': 'application/json' },
          body: '{}',
        },
      );
      expect(toggled.status).toBe(200);
      expect(await toggled.json()).toMatchObject({
        data: { id: createdProduct.data.id, isAvailable },
      });
      const publicDetail = await fetch(
        `${base}/api/v1/menu/products/${createdProduct.data.slug}`,
      );
      expect(publicDetail.status).toBe(isAvailable ? 200 : 404);
    }
  });
});
