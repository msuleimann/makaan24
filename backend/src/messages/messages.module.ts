import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post, Delete } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { Auth } from '../auth/guards/roles.guard';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

class MessageDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  body: string;
}

const PARTY = { select: { id: true, name: true } } as const;

/**
 * Private messages between an interested person and the advertiser, so neither has to
 * disclose an email address or phone number. Includes blocking and spam limits.
 */
@Injectable()
export class MessagesService {
  private readonly webUrl: string;
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.webUrl = config.getOrThrow<string>('WEB_URL');
  }

  private async assertNotBlocked(a: string, b: string) {
    const blocked = await this.prisma.userBlock.count({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } });
    if (blocked) throw new ForbiddenException({ message: 'Messaging is not possible', code: 'BLOCKED' });
  }

  private async assertRate(userId: string) {
    const since = new Date(Date.now() - 3600_000);
    const sent = await this.prisma.message.count({ where: { senderId: userId, createdAt: { gte: since } } });
    if (sent >= 30) throw new ForbiddenException({ message: 'Too many messages, please wait', code: 'RATE_LIMIT' });
    const newConversations = await this.prisma.conversation.count({ where: { buyerId: userId, createdAt: { gte: since } } });
    return newConversations;
  }

  async start(user: AuthUser, propertyId: string, body: string) {
    if (!user.emailVerifiedAt) throw new ForbiddenException({ message: 'Please verify your email address first', code: 'EMAIL_NOT_VERIFIED' });
    const property = await this.prisma.property.findFirst({ where: { id: propertyId, status: 'PUBLISHED' }, select: { id: true, userId: true, title: true } });
    if (!property) throw new NotFoundException('Property not found');
    if (property.userId === user.id) throw new BadRequestException('You cannot message your own listing');
    await this.assertNotBlocked(user.id, property.userId);
    const newConversations = await this.assertRate(user.id);
    const existing = await this.prisma.conversation.findUnique({ where: { propertyId_buyerId: { propertyId, buyerId: user.id } } });
    if (!existing && newConversations >= 10) throw new ForbiddenException({ message: 'Too many new conversations, please wait', code: 'RATE_LIMIT' });
    const conversation = existing ?? (await this.prisma.conversation.create({ data: { propertyId, buyerId: user.id, sellerId: property.userId } }));
    await this.post(conversation.id, user.id, property.userId, body);
    return this.get(user.id, conversation.id);
  }

  /** The other participant, or a clear error if they deleted their account. */
  private otherOf(c: { buyerId: string | null; sellerId: string | null }, userId: string): string {
    const other = c.buyerId === userId ? c.sellerId : c.buyerId;
    if (!other) throw new BadRequestException({ message: 'The other person has deleted their account', code: 'PARTICIPANT_DELETED' });
    return other;
  }

  async reply(user: AuthUser, conversationId: string, body: string) {
    const c = await this.loadParticipant(user.id, conversationId);
    const other = this.otherOf(c, user.id);
    await this.assertNotBlocked(user.id, other);
    await this.assertRate(user.id);
    await this.post(c.id, user.id, other, body);
    return this.get(user.id, c.id);
  }

  private async post(conversationId: string, senderId: string, recipientId: string, body: string) {
    await this.prisma.$transaction([
      this.prisma.message.create({ data: { conversationId, senderId, body } }),
      this.prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date() } }),
    ]);
    await this.notifications.create(recipientId, 'message.new', { conversationId });
    const recipient = await this.prisma.user.findUnique({ where: { id: recipientId }, select: { email: true, locale: true } });
    // The email contains only a link, never the message text.
    if (recipient) await this.mail.send(recipient.email, 'newMessage', recipient.locale, { link: `${this.webUrl}/messages/?c=${conversationId}` });
  }

  list(userId: string) {
    return this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      include: {
        property: { select: { id: true, title: true, status: true } },
        buyer: PARTY,
        seller: PARTY,
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, senderId: true, createdAt: true, readAt: true } },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
    });
  }

  private async loadParticipant(userId: string, conversationId: string) {
    const c = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!c || (c.buyerId !== userId && c.sellerId !== userId)) throw new NotFoundException('Conversation not found');
    return c;
  }

  async get(userId: string, conversationId: string) {
    await this.loadParticipant(userId, conversationId);
    await this.prisma.message.updateMany({ where: { conversationId, senderId: { not: userId }, readAt: null }, data: { readAt: new Date() } });
    const c = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      include: {
        property: { select: { id: true, title: true, status: true } },
        buyer: PARTY,
        seller: PARTY,
        messages: { orderBy: { createdAt: 'asc' }, take: 500, select: { id: true, body: true, senderId: true, createdAt: true, readAt: true } },
      },
    });
    const otherId = c.buyerId === userId ? c.sellerId : c.buyerId;
    const blocked = otherId ? await this.prisma.userBlock.count({ where: { blockerId: userId, blockedId: otherId } }) : 0;
    return { ...c, blockedByMe: blocked > 0, otherDeleted: !otherId };
  }

  async block(userId: string, conversationId: string) {
    const c = await this.loadParticipant(userId, conversationId);
    const other = this.otherOf(c, userId);
    await this.prisma.userBlock.upsert({ where: { blockerId_blockedId: { blockerId: userId, blockedId: other } }, create: { blockerId: userId, blockedId: other }, update: {} });
    await this.audit.log({ actorId: userId, action: 'messages.user_blocked', targetType: 'user', targetId: other });
    return { blocked: true };
  }

  async unblock(userId: string, conversationId: string) {
    const c = await this.loadParticipant(userId, conversationId);
    const other = this.otherOf(c, userId);
    await this.prisma.userBlock.deleteMany({ where: { blockerId: userId, blockedId: other } });
    return { blocked: false };
  }
}

@ApiTags('Messages')
@Controller()
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Post('properties/:id/conversations')
  @Auth()
  @Throttle({ default: { ttl: 60 * 60_000, limit: 20 } })
  start(@GetUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: MessageDto) {
    return this.messages.start(user, id, dto.body);
  }

  @Get('conversations')
  @Auth()
  list(@GetUser('id') userId: string) {
    return this.messages.list(userId);
  }

  @Get('conversations/:id')
  @Auth()
  get(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.messages.get(userId, id);
  }

  @Post('conversations/:id/messages')
  @Auth()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  reply(@GetUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: MessageDto) {
    return this.messages.reply(user, id, dto.body);
  }

  @Post('conversations/:id/block')
  @Auth()
  @HttpCode(200)
  block(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.messages.block(userId, id);
  }

  @Delete('conversations/:id/block')
  @Auth()
  unblock(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.messages.unblock(userId, id);
  }
}

@Module({ providers: [MessagesService], controllers: [MessagesController] })
export class MessagesModule {}
