import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { randomToken, sha256 } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresAt: Date;
}

/**
 * Refresh-token sessions with rotation and reuse detection:
 * each refresh revokes the presented token and issues a new one in the same family.
 * Presenting an already-rotated token revokes the entire family (likely token theft).
 */
@Injectable()
export class SessionsService {
  private readonly accessTtl: number;
  private readonly refreshDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.accessTtl = config.getOrThrow<number>('ACCESS_TOKEN_TTL_SECONDS');
    this.refreshDays = config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS');
  }

  signAccess(userId: string, tokenVersion: number) {
    return this.jwt.sign({ sub: userId, ver: tokenVersion, typ: 'access' }, { expiresIn: this.accessTtl });
  }

  async create(userId: string, tokenVersion: number, userAgent?: string, familyId: string = randomUUID()): Promise<IssuedTokens> {
    const refreshToken = randomToken();
    const refreshExpiresAt = new Date(Date.now() + this.refreshDays * 86_400_000);
    await this.prisma.session.create({
      data: { userId, familyId, tokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt, userAgent: userAgent?.slice(0, 120) },
    });
    return { accessToken: this.signAccess(userId, tokenVersion), refreshToken, accessExpiresIn: this.accessTtl, refreshExpiresAt };
  }

  async rotate(refreshToken: string, userAgent?: string): Promise<IssuedTokens & { userId: string }> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sha256(refreshToken || '') },
      include: { user: { select: { id: true, status: true, tokenVersion: true, suspendedUntil: true } } },
    });
    if (!session) throw new UnauthorizedException('Session expired');

    if (session.revokedAt) {
      if (session.replacedById) {
        // Reuse of a rotated token: revoke the whole family.
        await this.prisma.session.updateMany({
          where: { familyId: session.familyId, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'reuse-detected' },
        });
        await this.audit.log({ actorId: session.userId, action: 'auth.refresh_reuse_detected', targetType: 'session', targetId: session.familyId });
      }
      throw new UnauthorizedException('Session expired');
    }
    if (session.expiresAt < new Date() || session.user.status === 'BANNED' || isSuspended(session.user)) {
      throw new UnauthorizedException('Session expired');
    }

    const next = await this.create(session.userId, session.user.tokenVersion, userAgent ?? session.userAgent ?? undefined, session.familyId);
    const created = await this.prisma.session.findUniqueOrThrow({ where: { tokenHash: sha256(next.refreshToken) }, select: { id: true } });
    const { count } = await this.prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: 'rotated', replacedById: created.id, lastUsedAt: new Date() },
    });
    if (count !== 1) {
      // Concurrent refresh with the same token: treat as reuse.
      await this.prisma.session.updateMany({ where: { familyId: session.familyId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'reuse-detected' } });
      throw new UnauthorizedException('Session expired');
    }
    return { ...next, userId: session.userId };
  }

  async revoke(refreshToken: string) {
    const session = await this.prisma.session.findUnique({ where: { tokenHash: sha256(refreshToken || '') } });
    if (session) {
      await this.prisma.session.updateMany({ where: { familyId: session.familyId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'logout' } });
    }
  }

  /** Logs out every device: revokes all refresh tokens and invalidates outstanding access tokens. */
  async revokeAll(userId: string, reason: string) {
    await this.prisma.$transaction([
      this.prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: reason } }),
      this.prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } }),
    ]);
  }

  list(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, familyId: true, userAgent: true, createdAt: true, lastUsedAt: true },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  async revokeById(userId: string, sessionId: string) {
    const s = await this.prisma.session.findFirst({ where: { id: sessionId, userId } });
    if (s) await this.prisma.session.updateMany({ where: { familyId: s.familyId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'revoked-by-user' } });
  }
}

export function isSuspended(user: { status: string; suspendedUntil: Date | null }) {
  return user.status === 'SUSPENDED' && (!user.suspendedUntil || user.suspendedUntil > new Date());
}
