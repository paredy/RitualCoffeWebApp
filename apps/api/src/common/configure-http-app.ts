import { ValidationPipe } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import cookie from '@fastify/cookie';
import { AuthSettings } from '../auth/auth-settings.service.js';

// Shared by the real bootstrap and e2e tests so validation behaves identically.
export async function configureHttpApp(
  app: NestFastifyApplication,
): Promise<void> {
  await app.register(cookie);
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onSend', async (_request, reply) => {
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('X-Frame-Options', 'SAMEORIGIN');
      reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
      reply.header(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=(), payment=()',
      );
      reply.header(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data: blob:; frame-ancestors 'self'",
      );
    });
  const settings = app.get(AuthSettings);
  app.enableCors({
    origin: (origin, callback) =>
      callback(
        null,
        origin === undefined || settings.allowedOrigins.includes(origin),
      ),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: false,
    }),
  );
}
