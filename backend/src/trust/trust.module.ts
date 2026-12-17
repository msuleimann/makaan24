import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { randomBytes } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Auth } from '../auth/guards/roles.guard';
import { ContactTopic, ReportTarget } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
export const REPORT_CATEGORIES = ['fraud', 'discrimination', 'illegal_content', 'wrong_information', 'duplicate', 'copyright', 'privacy', 'spam', 'harassment', 'other'] as const;

class ReportDto {
  @IsEnum(ReportTarget) targetType: ReportTarget;
  @IsUUID() targetId: string;
  @IsIn(REPORT_CATEGORIES) category: string;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(3000) explanation: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120) reporterName?: string;
  @IsOptional() @Transform(trim) @IsEmail() @MaxLength(254) reporterEmail?: string;
  @IsBoolean() goodFaith: boolean;
}

class AppealDto {
  @IsEnum(ReportTarget) targetType: ReportTarget;
  @IsUUID() targetId: string;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(3000) text: string;
}

class ContactDto {
  @IsEnum(ContactTopic) topic: ContactTopic;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120) name?: string;
  @Transform(trim) @IsEmail() @MaxLength(254) email: string;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(5000) message: string;
  /** Honeypot field for bots – must stay empty. */
  @IsOptional() @IsString() @MaxLength(0) website?: string;
}

/**
 * Notice-and-action mechanism (DSA Art. 16): anyone can report content without an account,
 * receives a tracking code (confirmation of receipt) and can follow the decision.
 * Affected advertisers can appeal decisions (Art. 20); every decision is made by a human.
 */
@Injectable()
export class TrustService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private async targetExists(type: ReportTarget, id: string) {
    if (type === 'LISTING') return (await this.prisma.property.count({ where: { id } })) > 0;
    if (type === 'USER') return (await this.prisma.user.count({ where: { id } })) > 0;
    return (await this.prisma.message.count({ where: { id } })) > 0;
  }

  async report(dto: ReportDto, reporter?: AuthUser | null) {
    if (!dto.goodFaith) throw new BadRequestException('Please confirm that the notice is accurate and made in good faith');
    if (dto.targetType === 'MESSAGE') {
      // Only participants of a conversation can report its messages.
      const msg = reporter ? await this.prisma.message.findUnique({ where: { id: dto.targetId }, include: { conversation: true } }) : null;
      if (!msg || (msg.conversation.buyerId !== reporter!.id && msg.conversation.sellerId !== reporter!.id)) throw new NotFoundException('Content not found');
    } else if (!(await this.targetExists(dto.targetType, dto.targetId))) {
      throw new NotFoundException('Content not found');
    }
    const trackingCode = randomBytes(6).toString('hex').toUpperCase();
    await this.prisma.report.create({
      data: {
        trackingCode,
        targetType: dto.targetType,
        targetId: dto.targetId,
        category: dto.category,
        explanation: dto.explanation,
        reporterName: dto.reporterName,
        reporterEmail: dto.reporterEmail ?? reporter?.email,
        reporterId: reporter?.id,
        goodFaith: dto.goodFaith,
      },
    });
    return { received: true, trackingCode };
  }

  async status(trackingCode: string) {
    const r = await this.prisma.report.findUnique({
      where: { trackingCode: trackingCode.toUpperCase() },
      select: { trackingCode: true, status: true, decision: true, decisionReason: true, createdAt: true, decidedAt: true },
    });
    if (!r) throw new NotFoundException();
    return r;
  }

  async appeal(user: AuthUser, dto: AppealDto) {
    let owns = false;
    if (dto.targetType === 'LISTING') {
      const p = await this.prisma.property.findUnique({ where: { id: dto.targetId }, select: { userId: true, status: true } });
      owns = !!p && p.userId === user.id && p.status === 'REJECTED';
    } else if (dto.targetType === 'USER') {
      owns = dto.targetId === user.id;
    }
    if (!owns) throw new ForbiddenException('You can only appeal decisions about your own content');
    const open = await this.prisma.appeal.count({ where: { userId: user.id, targetId: dto.targetId, status: 'OPEN' } });
    if (open) throw new BadRequestException('An appeal for this decision is already open');
    const appeal = await this.prisma.appeal.create({ data: { userId: user.id, targetType: dto.targetType, targetId: dto.targetId, text: dto.text } });
    await this.audit.log({ actorId: user.id, action: 'appeal.created', targetType: dto.targetType.toLowerCase(), targetId: dto.targetId });
    return { id: appeal.id, status: appeal.status };
  }

  myAppeals(userId: string) {
    return this.prisma.appeal.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  async contact(dto: ContactDto, user?: AuthUser | null) {
    if (dto.website) return { received: true }; // honeypot hit: silently ignore
    await this.prisma.contactRequest.create({ data: { topic: dto.topic, name: dto.name, email: dto.email, message: dto.message, userId: user?.id } });
    return { received: true };
  }
}

@ApiTags('Reports, appeals & contact')
@Controller()
export class TrustController {
  constructor(private readonly trust: TrustService) {}

  @Post('reports')
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { ttl: 60 * 60_000, limit: 10 } })
  report(@Body() dto: ReportDto, @GetUser() user: AuthUser | null) {
    return this.trust.report(dto, user);
  }

  @Get('reports/:code')
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  status(@Param('code') code: string) {
    if (!/^[0-9A-Fa-f]{12}$/.test(code)) throw new NotFoundException();
    return this.trust.status(code);
  }

  @Post('appeals')
  @Auth()
  @Throttle({ default: { ttl: 60 * 60_000, limit: 10 } })
  appeal(@GetUser() user: AuthUser, @Body() dto: AppealDto) {
    return this.trust.appeal(user, dto);
  }

  @Get('appeals')
  @Auth()
  myAppeals(@GetUser('id') userId: string) {
    return this.trust.myAppeals(userId);
  }

  @Post('contact')
  @HttpCode(202)
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { ttl: 60 * 60_000, limit: 5 } })
  contact(@Body() dto: ContactDto, @GetUser() user: AuthUser | null) {
    return this.trust.contact(dto, user);
  }
}

/** Legal operator information and public feature flags for the clients. */
@ApiTags('Config')
@Controller()
export class PublicConfigController {
  constructor(private readonly config: ConfigService) {}

  @Get('config')
  get() {
    const c = this.config;
    const operator = {
      name: c.get('OPERATOR_NAME'),
      representative: c.get('OPERATOR_REPRESENTATIVE'),
      address: c.get('OPERATOR_ADDRESS'),
      email: c.get('OPERATOR_EMAIL'),
      phone: c.get('OPERATOR_PHONE'),
      register: c.get('OPERATOR_REGISTER'),
      vatId: c.get('OPERATOR_VAT_ID'),
    };
    return {
      environment: c.get('APP_ENV'),
      publicLaunch: c.get('PUBLIC_LAUNCH'),
      operator,
      operatorComplete: !!(operator.name && operator.address && operator.email),
      features: { payments: c.get('FEATURE_PAYMENTS'), messages: true, savedSearchAlerts: true },
      reportCategories: REPORT_CATEGORIES,
    };
  }
}

@Module({ providers: [TrustService], controllers: [TrustController, PublicConfigController] })
export class TrustModule {}

