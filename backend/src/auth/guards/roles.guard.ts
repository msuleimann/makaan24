import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UseGuards, applyDecorators } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '../../generated/prisma/client';
import { AuthUser } from '../auth.types';
import { JwtAuthGuard } from './jwt-auth.guard';

const ROLES_KEY = 'roles';
const VERIFIED_KEY = 'requireVerified';

/** Deny-by-default role check. Staff roles (moderator/admin) must have MFA enabled. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    const needVerified = this.reflector.getAllAndOverride<boolean>(VERIFIED_KEY, [ctx.getHandler(), ctx.getClass()]);
    const user = ctx.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw new ForbiddenException();
    if (needVerified && !user.emailVerifiedAt) throw new ForbiddenException({ message: 'Email not verified', code: 'EMAIL_NOT_VERIFIED' });
    if (roles?.length) {
      if (!roles.includes(user.role)) throw new ForbiddenException();
      if ((user.role === 'ADMIN' || user.role === 'MODERATOR') && !user.mfaEnabled) {
        throw new ForbiddenException({ message: 'Two-factor authentication is required for staff accounts', code: 'MFA_REQUIRED' });
      }
    }
    return true;
  }
}

/** Requires a logged-in user (optionally with given roles and/or a verified email). */
export function Auth(options: { roles?: UserRole[]; verified?: boolean } = {}) {
  return applyDecorators(
    SetMetadata(ROLES_KEY, options.roles ?? []),
    SetMetadata(VERIFIED_KEY, options.verified ?? false),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
  );
}

export const Staff = () => Auth({ roles: [UserRole.MODERATOR, UserRole.ADMIN] });
export const AdminOnly = () => Auth({ roles: [UserRole.ADMIN] });
