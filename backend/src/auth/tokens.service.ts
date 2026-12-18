import { BadRequestException, Injectable } from '@nestjs/common';
import { TokenType } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { randomToken, sha256 } from '../common/crypto';

const TTL_MINUTES: Record<TokenType, number> = {
  EMAIL_VERIFY: 24 * 60,
  PASSWORD_RESET: 30,
  EMAIL_CHANGE: 24 * 60,
  ACCOUNT_SETUP: 24 * 60,
};

/** Short-lived, single-use tokens. Only their SHA-256 hash is stored. */
@Injectable()
export class TokensService {
  constructor(private readonly prisma: PrismaService) {}

  async issue(userId: string, type: TokenType, newEmail?: string) {
    const token = randomToken();
    await this.prisma.$transaction([
      // Only the newest token of a type stays valid.
      this.prisma.verificationToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.verificationToken.create({
        data: { userId, type, newEmail, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TTL_MINUTES[type] * 60_000) },
      }),
    ]);
    return token;
  }

  /** Atomically consumes a token. Throws the same error for unknown, used or expired tokens. */
  async consume(token: string, type: TokenType) {
    const record = await this.prisma.verificationToken.findUnique({ where: { tokenHash: sha256(token || '') } });
    if (!record || record.type !== type || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired link');
    }
    const { count } = await this.prisma.verificationToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
    if (count !== 1) throw new BadRequestException('Invalid or expired link');
    return record;
  }
}
