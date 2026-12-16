import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { createConnection, Types, type Connection, type Model } from 'mongoose';
import { AppModule } from '../src/app.module.js';
import { configureHttpApp } from '../src/common/configure-http-app.js';
import { mountedApiUrl } from '../src/common/deployment.js';
import { AuthSettings } from '../src/auth/auth-settings.service.js';
import { PasswordService } from '../src/auth/password.service.js';
import { User } from '../src/users/schemas/user.schema.js';
import { Session } from '../src/auth/schemas/session.schema.js';
import { testMongoUri } from './mongo-test-connection.js';
import type { IncomingMessage } from 'node:http';

describe('Production cookies and CSRF under the cPanel mount', () => {
  let app: NestFastifyApplication | undefined;
  let connection: Connection | undefined;
  let users: Model<User>;
  let sessions: Model<Session>;
  const userId = new Types.ObjectId();
  const username = `cp_${userId.toHexString()}`;
  const password = 'Test-only deployment password 123';
  const origin = 'https://ritualcoffeelab.com';
  const settings = new AuthSettings({
    get: (key: string) =>
      ({ NODE_ENV: 'production', AUTH_ALLOWED_ORIGINS: origin })[key],
  } as unknown as ConfigService);

  beforeAll(async () => {
    connection = createConnection(testMongoUri(), {
      autoCreate: false,
      autoIndex: false,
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
      new FastifyAdapter({
        rewriteUrl: (request: IncomingMessage) =>
          mountedApiUrl(request.url ?? '/', '/app/api'),
      }),
    );
    await configureHttpApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    users = app.get<Model<User>>(getModelToken(User.name));
    sessions = app.get<Model<Session>>(getModelToken(Session.name));
    for (const model of [users, sessions]) {
      await model.createCollection();
      await model.createIndexes();
    }
    await users.create({
      _id: userId,
      username,
      name: 'Deployment test',
      email: `${userId.toHexString()}@example.test`,
      passwordHash: await new PasswordService().hash(password),
      role: 'barista',
    });
  }, 30000);

  afterAll(async () => {
    try {
      if (sessions) await sessions.deleteMany({ userId });
      if (users) await users.deleteOne({ _id: userId });
    } finally {
      await app?.close();
      await connection?.close();
    }
  });

  it.each(['/app/api/v1', '/v1'])(
    'retains secure sessions and requires CSRF when Passenger forwards %s',
    async (base) => {
      const login = await app!.inject({
        method: 'POST',
        url: `${base}/auth/login`,
        headers: { origin },
        payload: { username, password },
      });
      expect(login.statusCode).toBe(200);
      const sessionCookie = login.cookies.find(
        (cookie) => cookie.name === '__Host-ritual_session',
      )!;
      const setCookie = String(login.headers['set-cookie']);
      expect(setCookie).toContain('Secure');
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('Path=/');
      const cookie = `${sessionCookie.name}=${sessionCookie.value}`;
      expect(
        (
          await app!.inject({
            method: 'GET',
            url: `${base}/auth/me`,
            headers: { cookie },
          })
        ).statusCode,
      ).toBe(200);
      expect(
        (
          await app!.inject({
            method: 'POST',
            url: `${base}/auth/logout`,
            headers: { origin, cookie },
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app!.inject({
            method: 'POST',
            url: `${base}/auth/logout`,
            headers: { origin, cookie, 'x-csrf-token': login.json().csrfToken },
          })
        ).statusCode,
      ).toBe(204);
      expect(
        (
          await app!.inject({
            method: 'GET',
            url: `${base}/auth/me`,
            headers: { cookie },
          })
        ).statusCode,
      ).toBe(401);
    },
  );
});
