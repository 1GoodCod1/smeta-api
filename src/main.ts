import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { RequestHandler } from 'express';
import { json } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const isProduction = process.env.NODE_ENV === 'production';
  const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5174';

  app.getHttpAdapter().getInstance().set(
    'trust proxy',
    process.env.TRUST_PROXY === 'true' ? 1 : 'loopback',
  );
  app.use(json({ limit: '384kb', strict: true }) as RequestHandler);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(compression() as RequestHandler);
  app.enableCors({
    origin: isProduction ? [frontendUrl] : [frontendUrl, 'http://127.0.0.1:5174'],
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Request-Id'],
    exposedHeaders: ['Content-Disposition'],
    maxAge: 86400,
  });
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 4200);
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(`Smeta API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
