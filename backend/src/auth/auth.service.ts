import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from '../audit/audit.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { SELF_SELECT } from './auth.types';
import {
  ChangeEmailDto,
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  SetupAccountDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { MfaService } from './mfa.service';
import { isWeakPassword } from './password-policy';
import { PasswordService } from './password.service';
import { isSuspended, SessionsService } from './sessions.service';
import { TokensService } from './tokens.service';

const GENERIC = { message: 'If the details are correct, we have sent you an email.' };

/** Rejects common or guessable passwords with a stable error code the apps can translate. */
function assertStrong(password: string, context?: { email?: string | null; name?: string | null }) {
  if (isWeakPassword(password, context)) {
    throw new BadRequestException({ message: 'This password is too common or too easy to guess', code: 'WEAK_PASSWORD' });
  }
}

@Injectable()
export class AuthService {
  private readonly webUrl: string;
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
    private readonly tokens: TokensService,
    private readonly mfa: MfaService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.webUrl = config.getOrThrow<string>('WEB_URL');
  }

  private link(path: string, token: string) {
    return `${this.webUrl}${path}?token=${encodeURIComponent(token)}`;
  }

  /** Registration never reveals whether an email is already registered. */
  async register(dto: RegisterDto) {
    if (!dto.acceptTerms) throw new BadRequestException('Terms must be accepted');
    assertStrong(dto.password, { email: dto.email, name: dto.name });
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } });
    if (existing) {
      await this.passwords.hash(dto.password); // keep timing similar
      return GENERIC;
    }
    const user = await this.prisma.user.create({
      data: { email: dto.email, name: dto.name, locale: dto.locale ?? 'de', password: await this.passwords.hash(dto.password) },
    });
    const token = await this.tokens.issue(user.id, 'EMAIL_VERIFY');
    await this.mail.send(user.email, 'verify', user.locale, { link: this.link('/verify-email/', token) });
    await this.audit.log({ actorId: user.id, action: 'auth.register' });
    return GENERIC;
  }

  async resendVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) {
      const token = await this.tokens.issue(user.id, 'EMAIL_VERIFY');
      await this.mail.send(user.email, 'verify', user.locale, { link: this.link('/verify-email/', token) });
    }
    return GENERIC;
  }

  async verifyEmail(token: string) {
    const record = await this.tokens.consume(token, 'EMAIL_VERIFY');
    await this.prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } });
    await this.audit.log({ actorId: record.userId, action: 'auth.email_verified' });
    return { verified: true };
  }

  async login(dto: LoginDto, userAgent?: string) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const { ok, needsRehash } = await this.passwords.verify(user?.password, dto.password);
    if (!user || !ok) {
      if (user) await this.audit.log({ actorId: user.id, action: 'auth.login_failed' });
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status === 'BANNED' || isSuspended(user)) {
      throw new ForbiddenException({ message: 'Account is blocked', code: 'ACCOUNT_BLOCKED', until: user.suspendedUntil });
    }
    if (needsRehash) {
      await this.prisma.user.update({ where: { id: user.id }, data: { password: await this.passwords.hash(dto.password) } });
    }
    if (user.mfaEnabled) {
      const mfaToken = this.jwt.sign({ sub: user.id, typ: 'mfa' }, { expiresIn: 300 });
      return { mfaRequired: true as const, mfaToken };
    }
    return this.finishLogin(user.id, userAgent);
  }

  async loginWithMfa(mfaToken: string, code: string, userAgent?: string) {
    let sub: string;
    try {
      const payload = this.jwt.verify<{ sub: string; typ: string }>(mfaToken);
      if (payload.typ !== 'mfa') throw new Error();
      sub = payload.sub;
    } catch {
      throw new UnauthorizedException('Login expired, please start again');
    }
    if (!(await this.mfa.verify(sub, code))) {
      await this.audit.log({ actorId: sub, action: 'auth.mfa_failed' });
      throw new UnauthorizedException('Invalid code');
    }
    return this.finishLogin(sub, userAgent);
  }

  private async finishLogin(userId: string, userAgent?: string) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() }, select: { ...SELF_SELECT, tokenVersion: true } });
    const tokens = await this.sessions.create(user.id, user.tokenVersion, userAgent);
    await this.audit.log({ actorId: user.id, action: 'auth.login' });
    const { tokenVersion: _v, ...publicUser } = user;
    return { user: publicUser, ...tokens };
  }

  async refresh(refreshToken: string, userAgent?: string) {
    const tokens = await this.sessions.rotate(refreshToken, userAgent);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: tokens.userId }, select: SELF_SELECT });
    return { user, ...tokens };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.status !== 'BANNED') {
      const token = await this.tokens.issue(user.id, 'PASSWORD_RESET');
      await this.mail.send(user.email, 'reset', user.locale, { link: this.link('/reset-password/', token) });
      await this.audit.log({ actorId: user.id, action: 'auth.password_reset_requested' });
    }
    return GENERIC;
  }

  async resetPassword(dto: ResetPasswordDto) {
    assertStrong(dto.password); // before consuming the token, so a rejected password does not burn the link
    const record = await this.tokens.consume(dto.token, 'PASSWORD_RESET');
    const user = await this.prisma.user.update({
      where: { id: record.userId },
      // A working reset link proves control of the inbox.
      data: { password: await this.passwords.hash(dto.password), emailVerifiedAt: new Date() },
    });
    await this.sessions.revokeAll(user.id, 'password-reset');
    await this.mail.send(user.email, 'passwordChanged', user.locale, {});
    await this.audit.log({ actorId: user.id, action: 'auth.password_reset' });
    return { success: true };
  }

  async setupAccount(dto: SetupAccountDto) {
    assertStrong(dto.password);
    const record = await this.tokens.consume(dto.token, 'ACCOUNT_SETUP');
    await this.prisma.user.update({
      where: { id: record.userId },
      data: { password: await this.passwords.hash(dto.password), emailVerifiedAt: new Date() },
    });
    await this.sessions.revokeAll(record.userId, 'account-setup');
    await this.audit.log({ actorId: record.userId, action: 'auth.account_setup' });
    return { success: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto, userAgent?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await this.passwords.verify(user.password, dto.currentPassword)).ok) throw new BadRequestException('Current password is incorrect');
    assertStrong(dto.password, { email: user.email, name: user.name });
    await this.prisma.user.update({ where: { id: userId }, data: { password: await this.passwords.hash(dto.password) } });
    await this.sessions.revokeAll(userId, 'password-changed');
    await this.mail.send(user.email, 'passwordChanged', user.locale, {});
    await this.audit.log({ actorId: userId, action: 'auth.password_changed' });
    return this.finishLogin(userId, userAgent);
  }

  async requestEmailChange(userId: string, dto: ChangeEmailDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await this.passwords.verify(user.password, dto.currentPassword)).ok) throw new BadRequestException('Current password is incorrect');
    const taken = await this.prisma.user.findUnique({ where: { email: dto.newEmail }, select: { id: true } });
    if (!taken && dto.newEmail !== user.email) {
      const token = await this.tokens.issue(userId, 'EMAIL_CHANGE', dto.newEmail);
      await this.mail.send(dto.newEmail, 'emailChange', user.locale, { link: this.link('/confirm-email/', token) });
    }
    return GENERIC;
  }

  async confirmEmailChange(token: string) {
    const record = await this.tokens.consume(token, 'EMAIL_CHANGE');
    if (!record.newEmail) throw new BadRequestException('Invalid or expired link');
    const old = await this.prisma.user.findUniqueOrThrow({ where: { id: record.userId } });
    try {
      await this.prisma.user.update({ where: { id: record.userId }, data: { email: record.newEmail, emailVerifiedAt: new Date() } });
    } catch {
      throw new BadRequestException('Invalid or expired link');
    }
    await this.sessions.revokeAll(record.userId, 'email-changed');
    await this.mail.send(old.email, 'emailChanged', old.locale, {});
    await this.audit.log({ actorId: record.userId, action: 'auth.email_changed' });
    return { success: true };
  }

  getProfile(userId: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: SELF_SELECT });
  }

  updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name,
        locale: dto.locale,
        phone: dto.phone === undefined ? undefined : dto.phone || null,
        publicPhone: dto.publicPhone === undefined ? undefined : dto.publicPhone || null,
      },
      select: SELF_SELECT,
    });
  }

  async assertPassword(userId: string, password: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { password: true } });
    if (!(await this.passwords.verify(user.password, password)).ok) throw new BadRequestException('Password is incorrect');
  }

  /** GDPR Art. 20: machine-readable export of the account's data. */
  async exportData(userId: string) {
    const [profile, properties, favorites, savedSearches, notifications, messages, sessions, agencies] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { ...SELF_SELECT, lastLoginAt: true, updatedAt: true } }),
      this.prisma.property.findMany({ where: { userId }, include: { images: { select: { storageKey: true, position: true } }, features: { select: { feature: { select: { name: true } } } } } }),
      this.prisma.favorite.findMany({ where: { userId }, select: { propertyId: true, createdAt: true } }),
      this.prisma.savedSearch.findMany({ where: { userId } }),
      this.prisma.notification.findMany({ where: { userId } }),
      this.prisma.message.findMany({ where: { senderId: userId }, select: { conversationId: true, body: true, createdAt: true } }),
      this.prisma.session.findMany({ where: { userId }, select: { userAgent: true, createdAt: true, lastUsedAt: true, revokedAt: true } }),
      this.prisma.agencyMember.findMany({ where: { userId }, include: { agency: true } }),
    ]);
    await this.audit.log({ actorId: userId, action: 'privacy.data_exported' });
    return { exportedAt: new Date().toISOString(), profile, properties, favorites, savedSearches, notifications, messages, sessions, agencies };
  }

  /** GDPR Art. 17: deletes the account and all personal content, including stored image files. */
  async deleteAccount(userId: string, password: string, code?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await this.passwords.verify(user.password, password)).ok) throw new BadRequestException('Password is incorrect');
    if (user.mfaEnabled && !(await this.mfa.verify(userId, code ?? ''))) throw new BadRequestException('Invalid code');
    if (user.role === 'ADMIN') {
      const admins = await this.prisma.user.count({ where: { role: 'ADMIN', status: 'ACTIVE' } });
      if (admins <= 1) throw new ForbiddenException('The last administrator account cannot be deleted');
    }
    const images = await this.prisma.propertyImage.findMany({ where: { property: { userId } }, select: { storageKey: true } });
    await this.prisma.user.delete({ where: { id: userId } });
    await Promise.all(images.map((i) => this.storage.delete(i.storageKey)));
    // Keep only a pseudonymous trace that an account was deleted (no email, no name).
    await this.audit.log({ actorId: null, action: 'privacy.account_deleted', targetType: 'user', targetId: userId });
    return { deleted: true };
  }
}
