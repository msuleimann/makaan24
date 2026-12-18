import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from './auth.types';
import { AuthService } from './auth.service';
import { GetUser } from './decorators/get-user.decorator';
import {
  ChangeEmailDto,
  ChangePasswordDto,
  CodeDto,
  EmailDto,
  LoginDto,
  MfaLoginDto,
  PasswordConfirmDto,
  RegisterDto,
  ResetPasswordDto,
  SetupAccountDto,
  TokenDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { Auth } from './guards/roles.guard';
import { MfaService } from './mfa.service';
import { IssuedTokens, SessionsService } from './sessions.service';

export const REFRESH_COOKIE = 'm24_rt';
const CSRF_HEADER = 'x-requested-with';

class RefreshDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  refreshToken?: string;
}

class DeleteAccountDto extends PasswordConfirmDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;
}

/**
 * Web clients receive the refresh token only as an HttpOnly, Secure, SameSite=Strict cookie scoped to /api/auth
 * and keep the short-lived access token in memory. Native apps (header X-Client: app) receive the refresh token
 * in the body and store it in the platform's secure storage. Cookie-based endpoints additionally require the
 * custom header X-Requested-With, which cross-site forms cannot send (CSRF protection).
 */
@ApiTags('Auth')
@Controller()
export class AuthController {
  private readonly secure: boolean;
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly mfa: MfaService,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.secure = config.get<boolean>('COOKIE_SECURE') ?? false;
  }

  private isApp(req: Request) {
    return req.headers['x-client'] === 'app';
  }

  private respond(req: Request, res: Response, result: { user?: unknown } & IssuedTokens) {
    const { refreshToken, refreshExpiresAt, ...rest } = result;
    if (this.isApp(req)) return { ...rest, refreshToken, refreshExpiresAt };
    res.cookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'strict',
      path: '/api/auth',
      expires: refreshExpiresAt,
    });
    return rest;
  }

  private refreshTokenFrom(req: Request, body?: RefreshDto) {
    if (this.isApp(req)) return body?.refreshToken ?? '';
    if (req.headers[CSRF_HEADER] !== 'makaan24') throw new ForbiddenException('Missing CSRF header');
    return (req.cookies?.[REFRESH_COOKIE] as string | undefined) ?? '';
  }

  private clearCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: this.secure, sameSite: 'strict', path: '/api/auth' });
  }

  @Post('auth/register')
  @HttpCode(202)
  @Throttle({ default: { ttl: 60 * 60_000, limit: 5 } })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('auth/verify-email')
  @HttpCode(200)
  @Throttle({ default: { ttl: 15 * 60_000, limit: 20 } })
  verifyEmail(@Body() dto: TokenDto) {
    return this.auth.verifyEmail(dto.token);
  }

  @Post('auth/resend-verification')
  @HttpCode(202)
  @Throttle({ default: { ttl: 60 * 60_000, limit: 5 } })
  resend(@Body() dto: EmailDto) {
    return this.auth.resendVerification(dto.email);
  }

  @Post('auth/login')
  @HttpCode(200)
  @Throttle({ default: { ttl: 15 * 60_000, limit: 10 } })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto, req.headers['user-agent']);
    if ('mfaRequired' in result) return result;
    return this.respond(req, res, result);
  }

  @Post('auth/login/mfa')
  @HttpCode(200)
  @Throttle({ default: { ttl: 15 * 60_000, limit: 10 } })
  async loginMfa(@Body() dto: MfaLoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respond(req, res, await this.auth.loginWithMfa(dto.mfaToken, dto.code, req.headers['user-agent']));
  }

  @Post('auth/refresh')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  async refresh(@Body() dto: RefreshDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = this.refreshTokenFrom(req, dto);
    if (!token) throw new UnauthorizedException('No session');
    try {
      return this.respond(req, res, await this.auth.refresh(token, req.headers['user-agent']));
    } catch (err) {
      this.clearCookie(res);
      throw err;
    }
  }

  @Post('auth/logout')
  @HttpCode(200)
  async logout(@Body() dto: RefreshDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = this.refreshTokenFrom(req, dto);
    if (token) await this.sessions.revoke(token);
    this.clearCookie(res);
    return { success: true };
  }

  @Post('auth/forgot-password')
  @HttpCode(202)
  @Throttle({ default: { ttl: 60 * 60_000, limit: 5 } })
  forgot(@Body() dto: EmailDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Post('auth/reset-password')
  @HttpCode(200)
  @Throttle({ default: { ttl: 15 * 60_000, limit: 10 } })
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Post('auth/setup-account')
  @HttpCode(200)
  @Throttle({ default: { ttl: 15 * 60_000, limit: 10 } })
  setup(@Body() dto: SetupAccountDto) {
    return this.auth.setupAccount(dto);
  }

  @Post('auth/confirm-email-change')
  @HttpCode(200)
  confirmEmail(@Body() dto: TokenDto) {
    return this.auth.confirmEmailChange(dto.token);
  }

  // ───────── account (authenticated) ─────────

  @Get('account')
  @Auth()
  profile(@GetUser('id') userId: string) {
    return this.auth.getProfile(userId);
  }

  @Patch('account')
  @Auth()
  updateProfile(@GetUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(userId, dto);
  }

  @Post('account/password')
  @Auth()
  @HttpCode(200)
  @Throttle({ default: { ttl: 15 * 60_000, limit: 10 } })
  async changePassword(@GetUser('id') userId: string, @Body() dto: ChangePasswordDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respond(req, res, await this.auth.changePassword(userId, dto, req.headers['user-agent']));
  }

  @Post('account/email')
  @Auth()
  @HttpCode(202)
  @Throttle({ default: { ttl: 60 * 60_000, limit: 5 } })
  changeEmail(@GetUser('id') userId: string, @Body() dto: ChangeEmailDto) {
    return this.auth.requestEmailChange(userId, dto);
  }

  @Get('account/sessions')
  @Auth()
  listSessions(@GetUser('id') userId: string) {
    return this.sessions.list(userId);
  }

  @Delete('account/sessions/:id')
  @Auth()
  async revokeSession(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.sessions.revokeById(userId, id);
    return { success: true };
  }

  @Post('account/logout-all')
  @Auth()
  @HttpCode(200)
  async logoutAll(@GetUser('id') userId: string, @Res({ passthrough: true }) res: Response) {
    await this.sessions.revokeAll(userId, 'logout-all');
    await this.audit.log({ actorId: userId, action: 'auth.logout_all' });
    this.clearCookie(res);
    return { success: true };
  }

  @Post('account/mfa/setup')
  @Auth()
  @HttpCode(200)
  async mfaSetup(@GetUser() user: AuthUser, @Body() dto: PasswordConfirmDto) {
    await this.auth.assertPassword(user.id, dto.password);
    return this.mfa.startSetup(user.id, user.email);
  }

  @Post('account/mfa/enable')
  @Auth()
  @HttpCode(200)
  async mfaEnable(@GetUser('id') userId: string, @Body() dto: CodeDto) {
    const result = await this.mfa.enable(userId, dto.code);
    await this.audit.log({ actorId: userId, action: 'auth.mfa_enabled' });
    return result;
  }

  @Post('account/mfa/disable')
  @Auth()
  @HttpCode(200)
  async mfaDisable(@GetUser() user: AuthUser, @Body() dto: DeleteAccountDto) {
    if (user.role === 'ADMIN' || user.role === 'MODERATOR') throw new ForbiddenException('Two-factor authentication is mandatory for staff accounts');
    await this.auth.assertPassword(user.id, dto.password);
    if (!(await this.mfa.verify(user.id, dto.code ?? ''))) throw new ForbiddenException('Invalid code');
    await this.mfa.disable(user.id);
    await this.audit.log({ actorId: user.id, action: 'auth.mfa_disabled' });
    return { success: true };
  }

  @Get('account/export')
  @Auth()
  @Throttle({ default: { ttl: 60 * 60_000, limit: 5 } })
  exportData(@GetUser('id') userId: string) {
    return this.auth.exportData(userId);
  }

  @Post('account/delete')
  @Auth()
  @HttpCode(200)
  async deleteAccount(@GetUser('id') userId: string, @Body() dto: DeleteAccountDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.deleteAccount(userId, dto.password, dto.code);
    this.clearCookie(res);
    return result;
  }

  /** Lightweight check used by clients after login to show the verification banner. */
  @Get('auth/me')
  @Auth()
  me(@GetUser() user: AuthUser) {
    return user;
  }
}
