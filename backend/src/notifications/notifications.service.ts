import { Controller, Get, Global, HttpCode, Injectable, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Prisma } from '../generated/prisma/client';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { Auth } from '../auth/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, type: string, data?: Record<string, unknown>) {
    return this.prisma.notification.create({ data: { userId, type, data: data as Prisma.InputJsonValue | undefined } });
  }

  list(userId: string, unreadOnly = false) {
    return this.prisma.notification.findMany({
      where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  unreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id?: string) {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
    return { success: true };
  }
}

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @Auth()
  async list(@GetUser('id') userId: string, @Query('unread') unread?: string) {
    const [items, unreadCount] = await Promise.all([this.notifications.list(userId, unread === 'true'), this.notifications.unreadCount(userId)]);
    return { items, unreadCount };
  }

  @Post('read')
  @Auth()
  @HttpCode(200)
  readAll(@GetUser('id') userId: string) {
    return this.notifications.markRead(userId);
  }

  @Post(':id/read')
  @Auth()
  @HttpCode(200)
  read(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.notifications.markRead(userId, id);
  }
}

@Global()
@Module({ providers: [NotificationsService], controllers: [NotificationsController], exports: [NotificationsService] })
export class NotificationsModule {}
