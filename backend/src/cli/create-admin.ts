/**
 * Creates (or promotes) an administrator without any fixed password:
 *   node dist/cli/create-admin.js --email admin@example.com --name "Admin Name" [--promote]
 * Prints a one-time setup link (valid 24 h). Staff accounts must enable 2FA before using the admin area.
 */
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { arg, connect } from './db';
import { randomToken, sha256 } from '../common/crypto';

async function main() {
  const email = arg('email')?.trim().toLowerCase();
  const name = arg('name')?.trim() || 'Administrator';
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Usage: create-admin --email <email> --name <name> [--promote]');
  const prisma = connect();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && !process.argv.includes('--promote')) throw new Error('User exists. Re-run with --promote to make this account an administrator.');

  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data: { role: 'ADMIN', tokenVersion: { increment: 1 } } })
    : await prisma.user.create({
        data: { email, name, role: 'ADMIN', emailVerifiedAt: new Date(), password: await argon2.hash(randomBytes(32).toString('hex'), { type: argon2.argon2id }) },
      });

  const token = randomToken();
  await prisma.verificationToken.create({ data: { userId: user.id, type: 'ACCOUNT_SETUP', tokenHash: sha256(token), expiresAt: new Date(Date.now() + 24 * 3600_000) } });
  await prisma.auditLog.create({ data: { actorId: null, action: existing ? 'admin.promoted_via_cli' : 'admin.created_via_cli', targetType: 'user', targetId: user.id } });
  const web = (process.env.WEB_URL || 'http://localhost:3000').replace(/\/$/, '');
  console.log(`\nAdministrator ready: ${email}\nOne-time setup link (valid 24 hours, do not share):\n${web}/setup-account/?token=${token}\n`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
