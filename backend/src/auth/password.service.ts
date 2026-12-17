import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import * as bcrypt from 'bcryptjs';

/** argon2id parameters following the OWASP Password Storage Cheat Sheet (m=19 MiB, t=2, p=1). */
const ARGON = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class PasswordService {
  private dummy?: Promise<string>;

  hash(plain: string) {
    return argon2.hash(plain, ARGON);
  }

  /** Verifies a password. Returns needsRehash=true for legacy bcrypt or outdated argon2 parameters. */
  async verify(hash: string | null | undefined, plain: string): Promise<{ ok: boolean; needsRehash: boolean }> {
    if (!hash) {
      // Equalise timing for unknown accounts.
      this.dummy ??= this.hash('timing-equaliser');
      await argon2.verify(await this.dummy, plain).catch(() => false);
      return { ok: false, needsRehash: false };
    }
    if (hash.startsWith('$2')) {
      const ok = await bcrypt.compare(plain, hash);
      return { ok, needsRehash: ok };
    }
    const ok = await argon2.verify(hash, plain).catch(() => false);
    return { ok, needsRehash: ok && argon2.needsRehash(hash, ARGON) };
  }
}
