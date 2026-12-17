import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  
  // تكوين CORS
  app.enableCors({
    origin: configService.get('FRONTEND_URL'),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });
  
  // تكوين بادئة API
  app.setGlobalPrefix('api');
  
  // تكوين التحقق من البيانات
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  
  // تكوين Swagger
  const config = new DocumentBuilder()
    .setTitle('Makaan24 API')
    .setDescription('توثيق API لمنصة Makaan24 العقارية')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
  
  // تشغيل التطبيق
  const port = configService.get('PORT') || 3001;
  await app.listen(port);
  console.log(`التطبيق يعمل على المنفذ ${port}`);
}
bootstrap();

