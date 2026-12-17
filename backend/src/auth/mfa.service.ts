import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { decrypt, encrypt, randomToken } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

authenticator.options = { window: 1, step: 30, digits: 6 };

/** TOTP (RFC 6238) second factor with single-use recovery codes. */
@Injectable()
export class MfaService {
  private readonly key: string;
  constructor(private readonly prisma: PrismaService, config: ConfigService) {
    this.key = config.getOrThrow<string>('MFA_ENCRYPTION_KEY');
  }

  async startSetup(userId: string, email: string) {
    const secret = authenticator.generateSecret(20);
    // Stored encrypted but not yet enabled until the user proves possession with a code.
    await this.prisma.user.update({ where: { id: userId }, data: { mfaSecret: encrypt(this.key, secret), mfaEnabled: false } });
    return { secret, otpauthUrl: authenticator.keyuri(email, 'Makaan24', secret) };
  }

  async enable(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { mfaSecret: true } });
    if (!user.mfaSecret || !authenticator.check(code, decrypt(this.key, user.mfaSecret))) {
      throw new BadRequestException('Invalid code');
    }
    const codes = Array.from({ length: 10 }, () => randomToken(6).replace(/[-_]/g, 'x').slice(0, 10));
    const hashes = await Promise.all(codes.map((c) => argon2.hash(c, { type: argon2.argon2id })));
    await this.prisma.$transaction([
      this.prisma.recoveryCode.deleteMany({ where: { userId } }),
      this.prisma.recoveryCode.createMany({ data: hashes.map((codeHash) => ({ userId, codeHash })) }),
      this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: true } }),
    ]);
    return { recoveryCodes: codes };
  }

  async disable(userId: string) {
    await this.prisma.$transaction([
      this.prisma.recoveryCode.deleteMany({ where: { userId } }),
      this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: false, mfaSecret: null } }),
    ]);
  }

  /** Accepts a current TOTP code or an unused recovery code (which is then consumed). */
  async verify(userId: string, code: string): Promise<boolean> {
    const clean = (code || '').trim();
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { mfaSecret: true, mfaEnabled: true } });
    if (!user.mfaEnabled || !user.mfaSecret) return false;
    if (/^\d{6}$/.test(clean)) return authenticator.check(clean, decrypt(this.key, user.mfaSecret));
    const codes = await this.prisma.recoveryCode.findMany({ where: { userId, usedAt: null } });
    for (const rc of codes) {
      if (await argon2.verify(rc.codeHash, clean).catch(() => false)) {
        const { count } = await this.prisma.recoveryCode.updateMany({ where: { id: rc.id, usedAt: null }, data: { usedAt: new Date() } });
        return count === 1;
      }
    }
    return false;
  }
}
