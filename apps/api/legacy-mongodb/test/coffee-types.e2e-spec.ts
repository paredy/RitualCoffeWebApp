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
import { CoffeeType } from '../src/coffee-types/schemas/coffee-type.schema.js';
import { testMongoUri } from './mongo-test-connection.js';
import type { CreateCoffeeTypeDto } from '../src/coffee-types/dto/create-coffee-type.dto.js';
import type { CoffeeTypeResponseDto } from '../src/coffee-types/dto/coffee-type-response.dto.js';

interface FrontendCoffeeClient {
  listCoffeeTypes(signal: AbortSignal): Promise<CoffeeTypeResponseDto[]>;
  createCoffeeType(input: CreateCoffeeTypeDto): Promise<CoffeeTypeResponseDto>;
  updateCoffeeType(
    id: string,
    input: CreateCoffeeTypeDto,
  ): Promise<CoffeeTypeResponseDto>;
  publishCoffeeType(
    id: string,
    published: boolean,
  ): Promise<CoffeeTypeResponseDto>;
  deleteCoffeeType(id: string): Promise<void>;
}

describe('Coffee Types: consulta pública y escrituras protegidas', () => {
  let app: NestFastifyApplication | undefined;
  let connection: Connection | undefined;
  let users: Model<User>;
  let sessions: Model<Session>;
  let types: Model<CoffeeType>;
  const run = randomUUID();
  const origin = 'http://localhost:5173';
  const config: Record<string, string> = {
    NODE_ENV: 'test',
    AUTH_ALLOWED_ORIGINS: origin,
  };
  const settings = new AuthSettings({
    get: (key: string) => config[key],
  } as unknown as ConfigService);
  const userIds: Types.ObjectId[] = [];
  const slugs = new Set<string>();
  const credentials = new Map<string, { cookie: string; csrf: string }>();
  let serial = 0;
  const privateUrl = '/api/v1/barista/coffee-types';
  const publicUrl = '/api/v1/coffee-types';

  function body(extra: Record<string, unknown> = {}) {
    const payload = {
      name: 'Tipo de prueba',
      slug: `coffee-${run}-${serial++}`,
      classification: 'variety' as const,
      description: 'Descripción de prueba',
      ...extra,
    };
    if (
      typeof payload.slug === 'string' &&
      payload.slug.toLowerCase().includes(run)
    )
      slugs.add(payload.slug.trim().toLowerCase());
    return payload;
  }
  function headers(account = 'barista') {
    const auth = credentials.get(account)!;
    return { origin, cookie: auth.cookie, 'x-csrf-token': auth.csrf };
  }
  function create(payload = body(), account = 'barista') {
    return app!.inject({
      method: 'POST',
      url: privateUrl,
      headers: headers(account),
      payload,
    });
  }
  async function seed(extra: Record<string, unknown> = {}) {
    return types.create(body(extra));
  }
  async function publicIds() {
    const response = await app!.inject({ method: 'GET', url: publicUrl });
    expect(response.statusCode).toBe(200);
    const data = response.json().data as Array<{
      id: string;
      isPublished: boolean;
    }>;
    expect(data.every((type) => type.isPublished === true)).toBe(true);
    return data.map((type) => type.id);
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
    types = app.get(getModelToken(CoffeeType.name));
    for (const model of [users, sessions, types]) {
      await model.createCollection();
      await model.createIndexes();
    }
    const password = 'Test-only coffee type password 123';
    const passwordHash = await new PasswordService().hash(password);
    for (const account of [
      'admin',
      'barista',
      'revoked',
      'inactive',
      'expired',
    ]) {
      const id = new Types.ObjectId();
      userIds.push(id);
      const username = `coffee_${id.toHexString().slice(-18)}`;
      await users.create({
        _id: id,
        username,
        name: 'Prueba Coffee Types',
        email: `${id.toHexString()}@example.test`,
        passwordHash,
        role: account === 'admin' ? 'admin' : 'barista',
      });
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        headers: { origin },
        payload: { username, password },
      });
      expect(response.statusCode).toBe(200);
      credentials.set(account, {
        cookie: `${settings.cookieName}=${response.cookies.find((cookie) => cookie.name === settings.cookieName)!.value}`,
        csrf: response.json().csrfToken,
      });
      if (account === 'revoked') {
        expect(
          (
            await app.inject({
              method: 'POST',
              url: '/api/v1/auth/logout',
              headers: headers(account),
              payload: {},
            })
          ).statusCode,
        ).toBe(204);
      }
      if (account === 'inactive')
        await users.updateOne({ _id: id }, { $set: { isActive: false } });
      if (account === 'expired')
        await sessions.updateMany(
          { userId: id },
          { $set: { expiresAt: new Date(Date.now() - 1000) } },
        );
    }
  }, 30000);

  afterAll(async () => {
    try {
      if (types) await types.deleteMany({ slug: { $in: [...slugs] } });
      if (sessions) await sessions.deleteMany({ userId: { $in: userIds } });
      if (users) await users.deleteMany({ _id: { $in: userIds } });
    } finally {
      if (app) await app.close();
      if (connection) await connection.close();
    }
  });

  it.each(['admin', 'barista'])(
    'el cliente frontend completa el CRUD con la sesión de %s',
    async (account) => {
      // Load the real browser client at runtime without making the API's TypeScript
      // project compile frontend sources with its NodeNext configuration.
      const [frontendAuth, frontendCoffee] = await Promise.all([
        vi.importActual<{ getCsrfToken: () => string | undefined }>(
          '../../web/src/features/auth/api/authApi',
        ),
        vi.importActual<FrontendCoffeeClient>(
          '../../web/src/features/coffee-types/api/coffeeTypesAdminApi',
        ),
      ]);
      const auth = credentials.get(account)!;
      const csrf = vi
        .spyOn(frontendAuth, 'getCsrfToken')
        .mockReturnValue(auth.csrf);
      const realFetch = globalThis.fetch;
      let sends = 0;
      const transport = vi.fn(
        async (
          url: string | URL | Request,
          options?: RequestInit,
        ): Promise<Response> => {
          sends++;
          expect(options?.credentials).toBe('include');
          const requestHeaders = Object.fromEntries(
            new Headers(options?.headers).entries(),
          );
          const response = await app!.inject({
            method: options?.method as
              'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
            url:
              typeof url === 'string'
                ? url
                : url instanceof URL
                  ? url.href
                  : url.url,
            headers: { ...requestHeaders, origin, cookie: auth.cookie },
            ...(typeof options?.body === 'string'
              ? { payload: options.body }
              : {}),
          });
          return new Response(response.body, {
            status: response.statusCode,
            headers: { 'Content-Type': 'application/json' },
          });
        },
      );
      globalThis.fetch = transport as typeof fetch;
      try {
        const payload = {
          ...body(),
          classification: 'variety' as const,
          scientificName: null,
          origin: null,
          imageUrl: null,
          flavorNotes: [],
          isPublished: false,
          sortOrder: 0,
        };
        const created = await frontendCoffee.createCoffeeType(payload);
        const signal = new AbortController().signal;
        expect(
          (await frontendCoffee.listCoffeeTypes(signal)).some(
            (item) => item.id === created.id && !item.isPublished,
          ),
        ).toBe(true);
        expect((await types.findById(created.id).lean())?.isPublished).toBe(
          false,
        );
        await expect(frontendCoffee.createCoffeeType(payload)).rejects.toThrow(
          'Ya existe',
        );
        const updated = await frontendCoffee.updateCoffeeType(created.id, {
          ...payload,
          name: 'Actualizado desde el panel',
        });
        expect(updated.name).toBe('Actualizado desde el panel');
        expect(
          (await frontendCoffee.publishCoffeeType(created.id, true))
            .isPublished,
        ).toBe(true);
        expect(await publicIds()).toContain(created.id);
        expect(
          (await frontendCoffee.publishCoffeeType(created.id, false))
            .isPublished,
        ).toBe(false);
        expect(await publicIds()).not.toContain(created.id);
        expect(
          (await frontendCoffee.listCoffeeTypes(signal)).some(
            (item) => item.id === created.id,
          ),
        ).toBe(true);
        csrf.mockReturnValue(undefined);
        const before = sends;
        await expect(
          frontendCoffee.deleteCoffeeType(created.id),
        ).rejects.toThrow('sesión');
        expect(sends).toBe(before);
        expect(await types.findById(created.id).lean()).not.toBeNull();
        csrf.mockReturnValue('a'.repeat(43));
        await expect(
          frontendCoffee.deleteCoffeeType(created.id),
        ).rejects.toThrow('CSRF');
        expect(await types.findById(created.id).lean()).not.toBeNull();
        csrf.mockReturnValue(auth.csrf);
        await frontendCoffee.deleteCoffeeType(created.id);
        expect(await types.findById(created.id).lean()).toBeNull();
        expect(
          (await frontendCoffee.listCoffeeTypes(signal)).some(
            (item) => item.id === created.id,
          ),
        ).toBe(false);
      } finally {
        globalThis.fetch = realFetch;
        csrf.mockRestore();
      }
    },
  );

  it.each(['admin', 'barista'])(
    'GET privado devuelve publicados y borradores para %s sin exigir CSRF',
    async (account) => {
      const draft = await seed();
      const published = await seed({ isPublished: true });
      const response = await app!.inject({
        method: 'GET',
        url: privateUrl,
        headers: { cookie: credentials.get(account)!.cookie },
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      const data = response.json().data as Array<{
        id: string;
        isPublished: boolean;
      }>;
      expect(
        data.find((item) => item.id === draft._id.toHexString()),
      ).toMatchObject({ isPublished: false });
      expect(
        data.find((item) => item.id === published._id.toHexString()),
      ).toMatchObject({ isPublished: true });
      expect(await publicIds()).not.toContain(draft._id.toHexString());
      expect(await publicIds()).toContain(published._id.toHexString());
      expect(Object.keys(data[0]).sort()).toEqual(
        [
          'id',
          'name',
          'slug',
          'classification',
          'description',
          'scientificName',
          'origin',
          'flavorNotes',
          'imageUrl',
          'isPublished',
          'sortOrder',
        ].sort(),
      );
    },
  );

  it.each(['missing', 'wrong', 'revoked', 'inactive', 'expired'])(
    'GET privado rechaza sesión %s',
    async (account) => {
      const cookie =
        account === 'missing'
          ? undefined
          : account === 'wrong'
            ? `${settings.cookieName}=${'a'.repeat(43)}`
            : credentials.get(account)!.cookie;
      const response = await app!.inject({
        method: 'GET',
        url: privateUrl,
        headers: cookie ? { cookie } : {},
      });
      expect(response.statusCode).toBe(401);
    },
  );

  it('GET privado rechaza parámetros desconocidos', async () => {
    const response = await app!.inject({
      method: 'GET',
      url: `${privateUrl}?includeSecrets=true`,
      headers: { cookie: credentials.get('barista')!.cookie },
    });
    expect(response.statusCode).toBe(400);
  });

  it.each(['admin', 'barista'])(
    'permite el ciclo CUD y publicación a %s',
    async (account) => {
      const payload = body();
      const created = await create(payload, account);
      expect(created.statusCode).toBe(201);
      expect(created.headers['cache-control']).toBe('no-store');
      expect(created.json()).toEqual({
        data: {
          id: expect.stringMatching(/^[a-f0-9]{24}$/),
          ...payload,
          scientificName: null,
          origin: null,
          flavorNotes: [],
          imageUrl: null,
          isPublished: false,
          sortOrder: 0,
        },
      });
      const id: string = created.json().data.id;
      expect(await publicIds()).not.toContain(id);
      expect(await types.findById(id).lean()).toHaveProperty(
        'createdAt',
        expect.any(Date),
      );
      const updated = await app!.inject({
        method: 'PUT',
        url: `${privateUrl}/${id}`,
        headers: headers(account),
        payload: {
          name: ' Nombre actualizado ',
          description: ' Descripción actualizada ',
          isPublished: true,
          scientificName: ' Nombre científico ',
          origin: ' Origen ',
          imageUrl: '/images/coffee.jpg',
          flavorNotes: [' Floral ', ' Cacao '],
          sortOrder: 4,
        },
      });
      expect(updated.statusCode).toBe(200);
      expect(updated.json().data).toMatchObject({
        id,
        name: 'Nombre actualizado',
        description: 'Descripción actualizada',
        slug: payload.slug,
        isPublished: true,
        scientificName: 'Nombre científico',
        origin: 'Origen',
        flavorNotes: ['Floral', 'Cacao'],
        sortOrder: 4,
      });
      expect(await publicIds()).toContain(id);
      for (const isPublished of [false, false, true, true]) {
        const response = await app!.inject({
          method: 'PATCH',
          url: `${privateUrl}/${id}/publication`,
          headers: headers(account),
          payload: { isPublished },
        });
        expect(response.statusCode).toBe(200);
        expect(response.json().data).toMatchObject({ id, isPublished });
        expect((await types.findById(id).lean())?.isPublished).toBe(
          isPublished,
        );
        expect((await publicIds()).includes(id)).toBe(isPublished);
      }
      const deleted = await app!.inject({
        method: 'DELETE',
        url: `${privateUrl}/${id}`,
        headers: headers(account),
        payload: {},
      });
      expect(deleted.statusCode).toBe(200);
      expect(deleted.json()).toEqual({ success: true });
      expect(await types.findById(id).lean()).toBeNull();
      expect(await publicIds()).not.toContain(id);
    },
  );

  it('ordena todos los publicados por sortOrder e id y excluye borradores y campos internos', async () => {
    const draft = await seed();
    const second = await seed({ isPublished: true, sortOrder: 2 });
    const first = await seed({ isPublished: true, sortOrder: 1 });
    const tied = await seed({ isPublished: true, sortOrder: 1 });
    await types.collection.updateOne(
      { _id: first._id },
      { $set: { internalNote: 'No debe exponerse' } },
    );
    const response = await app!.inject({ method: 'GET', url: publicUrl });
    expect(response.statusCode).toBe(200);
    const data = response.json().data as Array<{ id: string }>;
    const ownedIds = [second, first, tied].map((type) =>
      type._id.toHexString(),
    );
    expect(
      data.filter((type) => ownedIds.includes(type.id)).map((type) => type.id),
    ).toEqual([first, tied, second].map((type) => type._id.toHexString()));
    expect(data.map((type) => type.id)).not.toContain(draft._id.toHexString());
    const item = data.find((type) => type.id === first._id.toHexString())!;
    expect(Object.keys(item).sort()).toEqual(
      [
        'id',
        'name',
        'slug',
        'classification',
        'description',
        'scientificName',
        'origin',
        'flavorNotes',
        'imageUrl',
        'isPublished',
        'sortOrder',
      ].sort(),
    );
  });

  it('PUT conserva los campos omitidos y permite limpiar campos opcionales', async () => {
    const type = await seed({
      scientificName: 'Nombre',
      origin: 'Origen',
      imageUrl: '/coffee.jpg',
      flavorNotes: ['Floral'],
      isPublished: true,
      sortOrder: 3,
    });
    const response = await app!.inject({
      method: 'PUT',
      url: `${privateUrl}/${type._id.toHexString()}`,
      headers: headers(),
      payload: {
        scientificName: null,
        origin: null,
        imageUrl: null,
        flavorNotes: [],
        isPublished: false,
        sortOrder: 0,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data).toMatchObject({
      name: type.name,
      slug: type.slug,
      classification: type.classification,
      description: type.description,
      scientificName: null,
      origin: null,
      imageUrl: null,
      flavorNotes: [],
      isPublished: false,
      sortOrder: 0,
    });
  });

  it('rechaza slugs repetidos normalizados con 409 al crear y actualizar', async () => {
    const existing = await seed();
    const duplicate = await create(
      body({ slug: ` ${existing.slug.toUpperCase()} ` }),
    );
    expect(duplicate.statusCode).toBe(409);
    const other = await seed();
    const before = JSON.stringify(await types.findById(other._id).lean());
    const update = await app!.inject({
      method: 'PUT',
      url: `${privateUrl}/${other._id.toHexString()}`,
      headers: headers(),
      payload: { slug: existing.slug, name: 'No debe guardarse' },
    });
    expect(update.statusCode).toBe(409);
    expect(JSON.stringify(await types.findById(other._id).lean())).toBe(before);
  });

  it('mantiene único el slug bajo creaciones simultáneas', async () => {
    const payload = body();
    const responses = await Promise.all([create(payload), create(payload)]);
    expect(
      responses.map((response) => response.statusCode).sort((a, b) => a - b),
    ).toEqual([201, 409]);
    expect(await types.countDocuments({ slug: payload.slug })).toBe(1);
  });

  describe.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
    '%s privado',
    (method) => {
      it.each([
        ['missing-session', 401],
        ['wrong-session', 401],
        ['revoked', 401],
        ['inactive', 401],
        ['expired', 401],
        ['missing-csrf', 403],
        ['wrong-csrf', 403],
        ['other-session-csrf', 403],
        ['missing-origin', 403],
        ['wrong-origin', 403],
      ] as const)('rechaza %s sin escribir', async (scenario, expected) => {
        const type =
          method === 'POST' ? null : await seed({ isPublished: true });
        const payload =
          method === 'POST'
            ? body()
            : method === 'PUT'
              ? { name: 'Cambio rechazado' }
              : method === 'PATCH'
                ? { isPublished: false }
                : {};
        const filter = type
          ? { _id: type._id }
          : { slug: (payload as { slug: string }).slug };
        const before = JSON.stringify(await types.find(filter).lean());
        const auth: Record<string, string> = { ...headers() };
        if (scenario === 'missing-session') delete auth.cookie;
        if (scenario === 'wrong-session')
          auth.cookie = `${settings.cookieName}=${'a'.repeat(43)}`;
        if (['revoked', 'inactive', 'expired'].includes(scenario))
          Object.assign(auth, headers(scenario));
        if (scenario === 'missing-csrf') delete auth['x-csrf-token'];
        if (scenario === 'wrong-csrf') auth['x-csrf-token'] = 'a'.repeat(43);
        if (scenario === 'other-session-csrf')
          auth['x-csrf-token'] = credentials.get('admin')!.csrf;
        if (scenario === 'missing-origin') delete auth.origin;
        if (scenario === 'wrong-origin') auth.origin = 'https://evil.example';
        const response = await app!.inject({
          method,
          url:
            privateUrl +
            (type ? `/${type._id.toHexString()}` : '') +
            (method === 'PATCH' ? '/publication' : ''),
          headers: auth,
          payload,
        });
        expect(response.statusCode).toBe(expected);
        expect(JSON.stringify(await types.find(filter).lean())).toBe(before);
      });
    },
  );

  it.each(['PUT', 'PATCH', 'DELETE'] as const)(
    '%s distingue id inválido (400) e inexistente (404)',
    async (method) => {
      for (const [id, status] of [
        ['no-es-id', 400],
        [new Types.ObjectId().toHexString(), 404],
      ] as const) {
        const response = await app!.inject({
          method,
          url:
            `${privateUrl}/${id}` + (method === 'PATCH' ? '/publication' : ''),
          headers: headers(),
          payload:
            method === 'PUT'
              ? { description: 'Actualizada' }
              : method === 'PATCH'
                ? { isPublished: true }
                : {},
        });
        expect(response.statusCode).toBe(status);
      }
    },
  );

  it.each([
    {},
    { isPublished: 'false' },
    { isPublished: null },
    { isPublished: true, sortOrder: 10 },
  ])('PATCH valida el Body: %j', async (payload) => {
    const type = await seed();
    const before = JSON.stringify(await types.findById(type._id).lean());
    const response = await app!.inject({
      method: 'PATCH',
      url: `${privateUrl}/${type._id.toHexString()}/publication`,
      headers: headers(),
      payload,
    });
    expect(response.statusCode).toBe(400);
    expect(JSON.stringify(await types.findById(type._id).lean())).toBe(before);
  });

  it('rechaza PUT vacío sin modificar el registro', async () => {
    const type = await seed();
    const before = JSON.stringify(await types.findById(type._id).lean());
    const response = await app!.inject({
      method: 'PUT',
      url: `${privateUrl}/${type._id.toHexString()}`,
      headers: headers(),
      payload: {},
    });
    expect(response.statusCode).toBe(400);
    expect(JSON.stringify(await types.findById(type._id).lean())).toBe(before);
  });

  it.each([
    { classification: 'drink' },
    { description: ' ' },
    { isPublished: 'true' },
    { sortOrder: -1 },
    { flavorNotes: [1] },
    { productId: '507f1f77bcf86cd799439011' },
  ])('POST rechaza datos inválidos sin insertar: %j', async (extra) => {
    const payload = body(extra);
    expect((await create(payload)).statusCode).toBe(400);
    expect(await types.countDocuments({ slug: payload.slug })).toBe(0);
  });

  it('no permite usar parámetros de consulta para exponer borradores o escribir', async () => {
    const response = await app!.inject({
      method: 'GET',
      url: `${publicUrl}?isPublished=false`,
    });
    expect(response.statusCode).toBe(400);
    const payload = body();
    const write = await app!.inject({
      method: 'POST',
      url: `${privateUrl}?override=true`,
      headers: headers(),
      payload,
    });
    expect(write.statusCode).toBe(400);
    expect(await types.countDocuments({ slug: payload.slug })).toBe(0);
  });

  it('funciona por HTTP real con cookie y CSRF al publicar e inactivar', async () => {
    await app!.listen(0, '127.0.0.1');
    const base = await app!.getUrl();
    const authHeaders = { ...headers(), 'Content-Type': 'application/json' };
    const created = await fetch(`${base}${privateUrl}`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(body()),
    });
    expect(created.status).toBe(201);
    const { data } = (await created.json()) as { data: { id: string } };
    for (const isPublished of [true, false]) {
      const response = await fetch(
        `${base}${privateUrl}/${data.id}/publication`,
        {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ isPublished }),
        },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        data: { id: data.id, isPublished },
      });
      const list = await fetch(`${base}${publicUrl}`);
      expect(list.status).toBe(200);
      const result = (await list.json()) as { data: Array<{ id: string }> };
      expect(result.data.some((type) => type.id === data.id)).toBe(isPublished);
    }
  });
});
