import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { AuthModule } from '../auth/auth.module';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { AdminOnly, Staff } from '../auth/guards/roles.guard';
import { SessionsService } from '../auth/sessions.service';
import { Prisma, PropertyStatus, UserRole } from '../generated/prisma/client';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { PropertiesModule } from '../properties/properties.module';
import { PropertiesService } from '../properties/properties.service';
import { LISTING_INCLUDE, presentPrivate } from '../properties/properties.presenter';
import { StorageService } from '../storage/storage.service';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page = 1;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(40) status?: string;
}

class ReasonDto {
  @Transform(trim) @IsString() @MinLength(5) @MaxLength(2000) reason: string;
}

class ModerateDto {
  @IsIn(['approve', 'reject']) decision: 'approve' | 'reject';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) reason?: string;
}

class UserStatusDto extends ReasonDto {
  @IsIn(['ACTIVE', 'SUSPENDED', 'BANNED']) status: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  @IsOptional() @IsDateString() until?: string;
}

class RoleDto extends ReasonDto {
  @IsEnum(UserRole) role: UserRole;
}

class ReportDecisionDto extends ReasonDto {
  @IsIn(['dismiss', 'remove_listing', 'suspend_user', 'delete_message']) action: 'dismiss' | 'remove_listing' | 'suspend_user' | 'delete_message';
}

class AppealDecisionDto extends ReasonDto {
  @IsIn(['UPHELD', 'REVERSED']) decision: 'UPHELD' | 'REVERSED';
}

class AgencyDecisionDto {
  @IsIn(['VERIFIED', 'REJECTED']) status: 'VERIFIED' | 'REJECTED';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) note?: string;
}

const PAGE = 25;
const USER_LIST_SELECT = { id: true, email: true, name: true, role: true, status: true, suspendedUntil: true, statusReason: true, emailVerifiedAt: true, mfaEnabled: true, createdAt: true, lastLoginAt: true, _count: { select: { properties: true } } } as const;

@Injectable()
export class AdminService {
  private readonly webUrl: string;
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly properties: PropertiesService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    private readonly storage: StorageService,
    config: ConfigService,
  ) {
    this.webUrl = config.getOrThrow<string>('WEB_URL');
  }

  async dashboard() {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const [users, newUsers, byStatus, openReports, openAppeals, pendingAgencies, openContacts] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: since } } }),
      this.prisma.property.groupBy({ by: ['status'], _count: { status: true } }),
      this.prisma.report.count({ where: { status: 'OPEN' } }),
      this.prisma.appeal.count({ where: { status: 'OPEN' } }),
      this.prisma.agency.count({ where: { verificationStatus: 'PENDING' } }),
      this.prisma.contactRequest.count({ where: { handledAt: null } }),
    ]);
    return {
      users,
      newUsers7d: newUsers,
      listings: Object.fromEntries(byStatus.map((s) => [s.status, s._count.status])),
      openReports,
      openAppeals,
      pendingAgencies,
      openContacts,
    };
  }

  // ───────── users ─────────
  async users(q: PageQuery) {
    const where: Prisma.UserWhereInput = {
      ...(q.q ? { OR: [{ email: { contains: q.q, mode: 'insensitive' } }, { name: { contains: q.q, mode: 'insensitive' } }] } : {}),
      ...(q.status ? { status: q.status as never } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: USER_LIST_SELECT, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * PAGE, take: PAGE }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: PAGE };
  }

  private async activeAdmins(excludeId?: string) {
    return this.prisma.user.count({ where: { role: 'ADMIN', status: 'ACTIVE', ...(excludeId ? { id: { not: excludeId } } : {}) } });
  }

  async setUserStatus(actor: AuthUser, id: string, dto: UserStatusDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException();
    if (id === actor.id) throw new BadRequestException('You cannot change your own status');
    if (user.role === 'ADMIN' && dto.status !== 'ACTIVE' && (await this.activeAdmins(id)) < 1) {
      throw new ForbiddenException('The last active administrator cannot be blocked');
    }
    if (dto.status === 'SUSPENDED' && !dto.until) throw new BadRequestException('A temporary suspension needs an end date');
    await this.prisma.user.update({
      where: { id },
      data: { status: dto.status, statusReason: dto.reason, suspendedUntil: dto.status === 'SUSPENDED' ? new Date(dto.until!) : null },
    });
    if (dto.status !== 'ACTIVE') await this.sessions.revokeAll(id, `status-${dto.status.toLowerCase()}`);
    await this.audit.log({ actorId: actor.id, action: `admin.user_${dto.status.toLowerCase()}`, targetType: 'user', targetId: id, reason: dto.reason, meta: { until: dto.until } });
    if (dto.status !== 'ACTIVE') {
      await this.mail.send(user.email, 'decision', user.locale, { decision: dto.status, reason: dto.reason, link: `${this.webUrl}/account/appeals/` });
    }
    return { success: true };
  }

  async setRole(actor: AuthUser, id: string, dto: RoleDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException();
    if (id === actor.id) throw new BadRequestException('You cannot change your own role');
    if (user.role === 'ADMIN' && dto.role !== 'ADMIN' && (await this.activeAdmins(id)) < 1) {
      throw new ForbiddenException('The last administrator cannot be demoted');
    }
    await this.prisma.user.update({ where: { id }, data: { role: dto.role } });
    await this.sessions.revokeAll(id, 'role-changed');
    await this.audit.log({ actorId: actor.id, action: 'admin.role_changed', targetType: 'user', targetId: id, reason: dto.reason, meta: { from: user.role, to: dto.role } });
    return { success: true };
  }

  // ───────── listings ─────────
  async listings(q: PageQuery) {
    const status = (q.status || 'PENDING_REVIEW') as PropertyStatus;
    const where: Prisma.PropertyWhereInput = {
      status,
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { city: { contains: q.q, mode: 'insensitive' } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.property.findMany({ where, include: LISTING_INCLUDE, orderBy: { updatedAt: 'asc' }, skip: (q.page - 1) * PAGE, take: PAGE }),
      this.prisma.property.count({ where }),
    ]);
    const context = await this.reviewContext(rows);
    return { items: rows.map((r) => ({ ...presentPrivate(r, this.storage, { staff: true }), review: context.get(r.id) })), total, page: q.page, pageSize: PAGE };
  }

  /**
   * Facts a reviewer needs to judge the signals – never a verdict: listings by other accounts with the
   * same text (to compare), the account's age and its earlier rejected listings.
   */
  private async reviewContext(rows: { id: string; userId: string; contentHash: string | null }[]) {
    const out = new Map<string, { duplicates: { id: string; title: string; status: PropertyStatus }[]; accountCreatedAt: Date | null; ownerRejected: number }>();
    const users = [...new Set(rows.map((r) => r.userId))];
    const [owners, rejected] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: users } }, select: { id: true, createdAt: true } }),
      Promise.all(users.map(async (u) => [u, await this.prisma.property.count({ where: { userId: u, status: 'REJECTED' } })] as const)),
    ]);
    const created = new Map(owners.map((u) => [u.id, u.createdAt]));
    const rej = new Map(rejected);
    for (const r of rows) {
      const duplicates = r.contentHash
        ? await this.prisma.property.findMany({
            where: { contentHash: r.contentHash, id: { not: r.id }, userId: { not: r.userId } },
            select: { id: true, title: true, status: true },
            orderBy: { createdAt: 'asc' },
            take: 3,
          })
        : [];
      out.set(r.id, { duplicates, accountCreatedAt: created.get(r.userId) ?? null, ownerRejected: rej.get(r.userId) ?? 0 });
    }
    return out;
  }

  moderate(actor: AuthUser, id: string, dto: ModerateDto) {
    return this.properties.moderate(id, actor, dto.decision, dto.reason);
  }

  // ───────── reports ─────────
  async reports(q: PageQuery) {
    const where: Prisma.ReportWhereInput = { status: (q.status || 'OPEN') as never };
    const [items, total] = await Promise.all([
      this.prisma.report.findMany({ where, orderBy: { createdAt: 'asc' }, skip: (q.page - 1) * PAGE, take: PAGE }),
      this.prisma.report.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: PAGE };
  }

  async decideReport(actor: AuthUser, id: string, dto: ReportDecisionDto) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException();
    if (report.status !== 'OPEN') throw new BadRequestException('Report already decided');
    let affectedUserId: string | null = null;
    if (dto.action === 'remove_listing') {
      if (report.targetType !== 'LISTING') throw new BadRequestException('Action does not match the reported content');
      const p = await this.prisma.property.update({ where: { id: report.targetId }, data: { status: 'REJECTED', statusReason: dto.reason } });
      affectedUserId = p.userId;
    } else if (dto.action === 'suspend_user') {
      // Moderators handle content; suspending accounts is an administrator decision.
      if (actor.role !== 'ADMIN') throw new ForbiddenException({ message: 'Only administrators can suspend accounts', code: 'ADMIN_REQUIRED' });
      const userId = report.targetType === 'USER' ? report.targetId : report.targetType === 'LISTING' ? (await this.prisma.property.findUniqueOrThrow({ where: { id: report.targetId } })).userId : (await this.prisma.message.findUniqueOrThrow({ where: { id: report.targetId } })).senderId;
      if (!userId) throw new BadRequestException('The author of this message has deleted their account');
      await this.setUserStatus(actor, userId, { status: 'SUSPENDED', reason: dto.reason, until: new Date(Date.now() + 14 * 86_400_000).toISOString() });
      affectedUserId = userId;
    } else if (dto.action === 'delete_message') {
      if (report.targetType !== 'MESSAGE') throw new BadRequestException('Action does not match the reported content');
      const m = await this.prisma.message.delete({ where: { id: report.targetId } });
      affectedUserId = m.senderId;
    }
    await this.prisma.report.update({
      where: { id },
      data: { status: dto.action === 'dismiss' ? 'DISMISSED' : 'ACTION_TAKEN', decision: dto.action, decisionReason: dto.reason, decidedById: actor.id, decidedAt: new Date() },
    });
    await this.audit.log({ actorId: actor.id, action: `moderation.report_${dto.action}`, targetType: 'report', targetId: id, reason: dto.reason });
    if (affectedUserId && dto.action !== 'suspend_user') {
      // Statement of reasons to the affected user (DSA Art. 17).
      const u = await this.prisma.user.findUnique({ where: { id: affectedUserId }, select: { email: true, locale: true } });
      await this.notifications.create(affectedUserId, 'moderation.decision', { action: dto.action, reason: dto.reason, targetType: report.targetType, targetId: report.targetId });
      if (u) await this.mail.send(u.email, 'decision', u.locale, { decision: dto.action, reason: dto.reason, link: `${this.webUrl}/account/appeals/` });
    }
    return { success: true };
  }

  // ───────── appeals ─────────
  appeals(q: PageQuery) {
    return this.prisma.appeal.findMany({ where: { status: (q.status || 'OPEN') as never }, orderBy: { createdAt: 'asc' }, take: 100 });
  }

  async decideAppeal(actor: AuthUser, id: string, dto: AppealDecisionDto) {
    const appeal = await this.prisma.appeal.findUnique({ where: { id } });
    if (!appeal) throw new NotFoundException();
    if (appeal.status !== 'OPEN') throw new BadRequestException('Appeal already decided');
    // An appeal is reviewed by someone other than the person who made the original decision.
    const ownDecision =
      (await this.prisma.auditLog.count({ where: { actorId: actor.id, targetId: appeal.targetId, OR: [{ action: { startsWith: 'moderation.' } }, { action: { startsWith: 'admin.user' } }] } })) +
      (await this.prisma.report.count({ where: { decidedById: actor.id, targetId: appeal.targetId } }));
    if (ownDecision > 0) throw new ForbiddenException({ message: 'Appeals must be decided by a different reviewer', code: 'SAME_REVIEWER' });
    if (dto.decision === 'REVERSED') {
      if (appeal.targetType === 'LISTING') await this.prisma.property.update({ where: { id: appeal.targetId }, data: { status: 'PENDING_REVIEW', statusReason: null } });
      if (appeal.targetType === 'USER') await this.prisma.user.update({ where: { id: appeal.targetId }, data: { status: 'ACTIVE', suspendedUntil: null, statusReason: null } });
    }
    await this.prisma.appeal.update({ where: { id }, data: { status: dto.decision, decisionReason: dto.reason, decidedById: actor.id, decidedAt: new Date() } });
    await this.notifications.create(appeal.userId, 'appeal.decided', { decision: dto.decision, reason: dto.reason });
    await this.audit.log({ actorId: actor.id, action: `moderation.appeal_${dto.decision.toLowerCase()}`, targetType: 'appeal', targetId: id, reason: dto.reason });
    return { success: true };
  }

  // ───────── agencies, contact, audit ─────────
  agencies(q: PageQuery) {
    return this.prisma.agency.findMany({ where: q.status ? { verificationStatus: q.status as never } : {}, orderBy: { updatedAt: 'desc' }, take: 100 });
  }

  async decideAgency(actor: AuthUser, id: string, dto: AgencyDecisionDto) {
    await this.prisma.agency.update({ where: { id }, data: { verificationStatus: dto.status, verificationNote: dto.note, verifiedAt: dto.status === 'VERIFIED' ? new Date() : null } });
    await this.audit.log({ actorId: actor.id, action: `admin.agency_${dto.status.toLowerCase()}`, targetType: 'agency', targetId: id, reason: dto.note });
    return { success: true };
  }

  contacts(q: PageQuery) {
    return this.prisma.contactRequest.findMany({ where: q.status === 'handled' ? { handledAt: { not: null } } : { handledAt: null }, orderBy: { createdAt: 'asc' }, take: 100 });
  }

  async handleContact(actor: AuthUser, id: string) {
    await this.prisma.contactRequest.update({ where: { id }, data: { handledAt: new Date() } });
    await this.audit.log({ actorId: actor.id, action: 'admin.contact_handled', targetType: 'contact', targetId: id });
    return { success: true };
  }

  async auditLog(q: PageQuery) {
    const where: Prisma.AuditLogWhereInput = q.q ? { OR: [{ action: { contains: q.q } }, { targetId: q.q }, { actorId: q.q }] } : {};
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * 50, take: 50 }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: 50 };
  }

  /** Aggregated transparency figures (DSA Art. 15/24) for a period. */
  async transparency(fromIso?: string) {
    const from = fromIso ? new Date(fromIso) : new Date(Date.now() - 365 * 86_400_000);
    const [reports, byCategory, decisions, appeals] = await Promise.all([
      this.prisma.report.count({ where: { createdAt: { gte: from } } }),
      this.prisma.report.groupBy({ by: ['category'], where: { createdAt: { gte: from } }, _count: { category: true } }),
      this.prisma.report.groupBy({ by: ['decision'], where: { decidedAt: { gte: from } }, _count: { decision: true } }),
      this.prisma.appeal.groupBy({ by: ['status'], where: { createdAt: { gte: from } }, _count: { status: true } }),
    ]);
    return { from, reports, byCategory, decisions, appeals };
  }
}

@ApiTags('Admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard') @Staff()
  dashboard() { return this.admin.dashboard(); }

  @Get('users') @AdminOnly()
  users(@Query() q: PageQuery) { return this.admin.users(q); }

  @Post('users/:id/status') @AdminOnly() @HttpCode(200)
  userStatus(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UserStatusDto) { return this.admin.setUserStatus(actor, id, dto); }

  @Post('users/:id/role') @AdminOnly() @HttpCode(200)
  userRole(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: RoleDto) { return this.admin.setRole(actor, id, dto); }

  @Get('listings') @Staff()
  listings(@Query() q: PageQuery) { return this.admin.listings(q); }

  @Post('listings/:id/moderate') @Staff() @HttpCode(200)
  moderate(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ModerateDto) { return this.admin.moderate(actor, id, dto); }

  @Get('reports') @Staff()
  reports(@Query() q: PageQuery) { return this.admin.reports(q); }

  @Post('reports/:id/decide') @Staff() @HttpCode(200)
  decideReport(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ReportDecisionDto) { return this.admin.decideReport(actor, id, dto); }

  @Get('appeals') @Staff()
  appeals(@Query() q: PageQuery) { return this.admin.appeals(q); }

  @Post('appeals/:id/decide') @Staff() @HttpCode(200)
  decideAppeal(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: AppealDecisionDto) { return this.admin.decideAppeal(actor, id, dto); }

  @Get('agencies') @AdminOnly()
  agencies(@Query() q: PageQuery) { return this.admin.agencies(q); }

  @Post('agencies/:id/decide') @AdminOnly() @HttpCode(200)
  decideAgency(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: AgencyDecisionDto) { return this.admin.decideAgency(actor, id, dto); }

  @Get('contacts') @Staff()
  contacts(@Query() q: PageQuery) { return this.admin.contacts(q); }

  @Post('contacts/:id/handled') @Staff() @HttpCode(200)
  handleContact(@GetUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string) { return this.admin.handleContact(actor, id); }

  @Get('audit') @AdminOnly()
  auditLog(@Query() q: PageQuery) { return this.admin.auditLog(q); }

  @Get('transparency') @Staff()
  transparency(@Query('from') from?: string) { return this.admin.transparency(from); }
}

@Module({ imports: [AuthModule, PropertiesModule], providers: [AdminService], controllers: [AdminController] })
export class AdminModule {}
