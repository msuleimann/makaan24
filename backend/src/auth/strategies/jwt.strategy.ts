import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AccessPayload, AuthUser } from '../auth.types';
import { isSuspended } from '../sessions.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
      algorithms: ['HS256'],
    });
  }

  /** Every request re-checks account status and token version, so bans and "logout everywhere" apply immediately. */
  async validate(payload: AccessPayload): Promise<AuthUser> {
    if (payload.typ !== 'access') throw new UnauthorizedException();
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, status: true, suspendedUntil: true, tokenVersion: true, emailVerifiedAt: true, mfaEnabled: true, locale: true },
    });
    if (!user || user.tokenVersion !== payload.ver || user.status === 'BANNED' || isSuspended(user)) {
      throw new UnauthorizedException();
    }
    const { tokenVersion: _v, suspendedUntil: _s, ...authUser } = user;
    return authUser;
  }
}
