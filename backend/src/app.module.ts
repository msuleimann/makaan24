import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { VisitorThrottlerGuard } from './common/throttler.guard';
import { AdminModule } from './admin/admin.module';
import { AgenciesModule } from './agencies/agencies.module';
import { AppController } from './app.controller';
import { AuditModule } from './audit/audit.service';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './config/env.validation';
import { EngagementModule } from './engagement/engagement.module';
import { MailModule } from './mail/mail.service';
import { MessagesModule } from './messages/messages.module';
import { NotificationsModule } from './notifications/notifications.service';
import { PlacesModule } from './places/places.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { PropertiesModule } from './properties/properties.module';
import { StorageModule } from './storage/storage.module';
import { TrustModule } from './trust/trust.module';

@Module({
  imports: [
    PlacesModule,
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv, envFilePath: process.env.APP_ENV === 'test' ? [] : ['.env'] }),
    // In-memory rate limits are per process. With several API replicas, configure a shared store (e.g. Redis) – see docs/launch/SECURITY.md.
    ThrottlerModule.forRoot({
      // General per-IP limit for reads. Many people in Syria share one public IP (carrier-grade NAT),
      // so this is generous; logins, messages and uploads have much stricter limits of their own.
      throttlers: [{ ttl: 60_000, limit: Number(process.env.RATE_LIMIT_PER_MINUTE) || 300 }],
      // Tests disable limits except in the dedicated rate-limit test (TEST_THROTTLE=1).
      skipIf: () => process.env.APP_ENV === 'test' && process.env.TEST_THROTTLE !== '1',
    }),
    PrismaModule,
    AuditModule,
    MailModule,
    NotificationsModule,
    StorageModule,
    AuthModule,
    PropertiesModule,
    EngagementModule,
    MessagesModule,
    TrustModule,
    AgenciesModule,
    AdminModule,
    PaymentsModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: VisitorThrottlerGuard }],
})
export class AppModule {}
