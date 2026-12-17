import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { resolve } from 'path';
import { AppModule } from './app.module';

export function configureApp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  const origins = config.get<string[]>('CORS_ORIGINS') ?? [];

  app.set('trust proxy', 1);
  app.use(
    helmet({
      // Images are loaded by the web app and the mobile app from other origins.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors({
    origin: (origin, callback) => {
      // Requests without Origin (curl, server-side, native) are allowed.
      if (!origin || origins.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'), false);
    },
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  });

  app.useStaticAssets(resolve(config.get<string>('UPLOAD_DIR') ?? 'uploads'), {
    prefix: '/uploads/',
    maxAge: '30d',
    immutable: true,
    index: false,
    dotfiles: 'deny',
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.enableShutdownHooks();
  return app;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: true });
  app.useBodyParser('json', { limit: '1mb' });
  configureApp(app);
  const config = app.get(ConfigService);

  if (config.get<boolean>('ENABLE_SWAGGER')) {
    const doc = new DocumentBuilder()
      .setTitle('Makaan24 API')
      .setDescription('REST API for the Makaan24 real-estate platform')
      .setVersion('1.1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  }

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port, '0.0.0.0');
  Logger.log(`Makaan24 API listening on port ${port}`, 'Bootstrap');
}

if (require.main === module) {
  bootstrap();
}
