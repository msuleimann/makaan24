import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

export function configureApp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  const origins = config.get<string[]>('CORS_ORIGINS') ?? [];

  // Exactly one reverse proxy (Caddy) sits in front of the API.
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || origins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Client', 'Idempotency-Key'],
    maxAge: 86400,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      // Never echo submitted values back in validation errors.
      validationError: { target: false, value: false },
    }),
  );
  app.enableShutdownHooks();
  return app;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  app.useBodyParser('json', { limit: '256kb' });
  configureApp(app);
  const config = app.get(ConfigService);

  if (config.get<boolean>('ENABLE_SWAGGER')) {
    const doc = new DocumentBuilder().setTitle('Makaan24 API').setVersion('1.2.0').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  }

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port, '0.0.0.0');
  Logger.log(`Makaan24 API (${config.get('APP_ENV')}) listening on port ${port}`, 'Bootstrap');
}

if (require.main === module) {
  bootstrap().catch((err) => {
    console.error('Failed to start Makaan24 API', err);
    process.exit(1);
  });
}
