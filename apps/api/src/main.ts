import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { configureHttpApp } from './common/configure-http-app.js';
import { apiMountPath, mountedApiUrl } from './common/deployment.js';
import type { IncomingMessage } from 'node:http';

async function bootstrap() {
  const mount = apiMountPath(process.env.API_MOUNT_PATH);
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      bodyLimit: 4.5 * 1024 * 1024,
      rewriteUrl: (request: IncomingMessage) =>
        mountedApiUrl(request.url ?? '/', mount),
    }),
  );

  await configureHttpApp(app);

  // Puerto del backend
  const port = Number(process.env.PORT ?? 3000);

  await app.listen(port, '127.0.0.1');

  console.log(`Ritual Coffee API iniciada. Ruta: ${mount || '/api'}/v1`);
}

await bootstrap();
