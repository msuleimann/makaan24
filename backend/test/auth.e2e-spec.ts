import * as bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import { bearer, cleanup, createApp, Ctx, PASSWORD, staffUser, tokenFromMail, verifiedUser } from './helpers';

describe('Authentication & account security (e2e)', () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await createApp();
  });
  afterAll(() => cleanup(ctx));

  it('reports health and readiness', async () => {
    const res = await ctx.http().get('/api/health').expect(200);
    expect(res.body).toMatchObject({ database: 'up', migrations: 'up', storage: 'up' });
    await ctx.http().get('/api/health/ready').expect(200);
    await ctx.http().get('/api/health/live').expect(200, { status: 'ok' });
  });

  it('registration does not reveal whether an email exists and requires accepting the terms', async () => {
    const email = `enum-${ctx.stamp}@test.local`;
    const body = { name: 'Enum Test', email, password: PASSWORD, acceptTerms: true };
    const a = await ctx.http().post('/api/auth/register').send(body).expect(202);
    const b = await ctx.http().post('/api/auth/register').send({ ...body, email: email.toUpperCase() }).expect(202);
    expect(a.body).toEqual(b.body);
    expect(await ctx.prisma.user.count({ where: { email } })).toBe(1);
    await ctx.http().post('/api/auth/register').send({ ...body, email: `x-${email}`, acceptTerms: false }).expect(400);
    await ctx.http().post('/api/auth/register').send({ ...body, email: `y-${email}`, password: 'short1' }).expect(400);
    const weak = await ctx.http().post('/api/auth/register').send({ ...body, email: `w-${email}`, password: 'Password2026!' }).expect(400);
    expect(weak.body.code).toBe('WEAK_PASSWORD');
    await ctx.http().post('/api/auth/register').send({ ...body, email: `z-${email}`, role: 'ADMIN' }).expect(400);
  });

  it('verification tokens are single-use and stored only as hashes', async () => {
    const email = `verify-${ctx.stamp}@test.local`;
    await ctx.http().post('/api/auth/register').send({ name: 'Verify', email, password: PASSWORD, acceptTerms: true }).expect(202);
    const token = tokenFromMail(ctx, email);
    const stored = await ctx.prisma.verificationToken.findFirst({ where: { user: { email } } });
    expect(stored?.tokenHash).not.toContain(token);
    await ctx.http().post('/api/auth/verify-email').send({ token }).expect(200);
    await ctx.http().post('/api/auth/verify-email').send({ token }).expect(400);
  });

  it('unverified users can log in but cannot publish', async () => {
    const email = `unverified-${ctx.stamp}@test.local`;
    await ctx.http().post('/api/auth/register').send({ name: 'Unverified', email, password: PASSWORD, acceptTerms: true }).expect(202);
    const login = await ctx.http().post('/api/auth/login').set('X-Client', 'app').send({ email, password: PASSWORD }).expect(200);
    const res = await ctx.http().post('/api/properties').set(bearer(login.body.accessToken)).send({ title: 'x' });
    expect([400, 403]).toContain(res.status);
  });

  it('rate-limits login attempts per client', async () => {
    process.env.TEST_THROTTLE = '1';
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) {
        statuses.push((await ctx.http().post('/api/auth/login').send({ email: `rl-${ctx.stamp}@test.local`, password: 'Falsch-123456' })).status);
      }
      expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
      expect(statuses.slice(10)).toEqual([429, 429]);
    } finally {
      delete process.env.TEST_THROTTLE;
    }
  });

  it('server-side requests from the web server are limited per visitor only with the internal key', async () => {
    process.env.TEST_THROTTLE = '1';
    process.env.INTERNAL_API_KEY = 'k'.repeat(40);
    const login = (headers: Record<string, string>) =>
      ctx.http().post('/api/auth/login').set(headers).send({ email: `rl2-${ctx.stamp}@test.local`, password: 'Falsch-123456' });
    const internal = (ip: string) => ({ 'x-m24-internal-key': 'k'.repeat(40), 'x-m24-client-ip': ip });
    try {
      const a: number[] = [];
      for (let i = 0; i < 11; i++) a.push((await login(internal('10.9.0.1'))).status);
      expect(a.slice(0, 10).every((s) => s === 401)).toBe(true);
      expect(a[10]).toBe(429);
      // Another visitor behind the same web server has their own limit.
      expect((await login(internal('10.9.0.2'))).status).toBe(401);
      // Without the right key the visitor header is ignored: the request counts for the connecting address.
      const forged: number[] = [];
      for (let i = 0; i < 11; i++) forged.push((await login({ 'x-m24-internal-key': 'x'.repeat(40), 'x-m24-client-ip': `10.9.1.${i}` })).status);
      expect(forged).toContain(429);
      expect((await login(internal('not-an-ip'))).status).toBe(429);
    } finally {
      delete process.env.TEST_THROTTLE;
      delete process.env.INTERNAL_API_KEY;
    }
  });

  it('rejects wrong passwords with a generic error', async () => {
    const u = await verifiedUser(ctx, 'wrongpw');
    const a = await ctx.http().post('/api/auth/login').send({ email: u.email, password: 'Falsch-123456' }).expect(401);
    const b = await ctx.http().post('/api/auth/login').send({ email: `nobody-${ctx.stamp}@test.local`, password: 'Falsch-123456' }).expect(401);
    expect(a.body.message).toBe(b.body.message);
  });

  it('upgrades legacy bcrypt hashes to argon2id on login', async () => {
    const u = await verifiedUser(ctx, 'legacy');
    await ctx.prisma.user.update({ where: { id: u.id }, data: { password: await bcrypt.hash(PASSWORD, 10) } });
    await ctx.http().post('/api/auth/login').send({ email: u.email, password: PASSWORD }).expect(200);
    const after = await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after.password.startsWith('$argon2id$')).toBe(true);
  });

  it('web login sets a hardened refresh cookie; refresh needs the CSRF header and rotates the token', async () => {
    const u = await verifiedUser(ctx, 'cookie');
    const login = await ctx.http().post('/api/auth/login').send({ email: u.email, password: PASSWORD }).expect(200);
    expect(login.body.refreshToken).toBeUndefined();
    const cookie = (login.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('m24_rt='))!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    const cookiePair = cookie.split(';')[0];

    await ctx.http().post('/api/auth/refresh').set('Cookie', cookiePair).expect(403);
    const r1 = await ctx.http().post('/api/auth/refresh').set('Cookie', cookiePair).set('X-Requested-With', 'makaan24').expect(200);
    const rotated = (r1.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    expect(rotated).not.toBe(cookiePair);

    // Reusing the old token is detected and kills the whole session family.
    await ctx.http().post('/api/auth/refresh').set('Cookie', cookiePair).set('X-Requested-With', 'makaan24').expect(401);
    await ctx.http().post('/api/auth/refresh').set('Cookie', rotated).set('X-Requested-With', 'makaan24').expect(401);
  });

  it('logout everywhere invalidates access and refresh tokens immediately', async () => {
    const u = await verifiedUser(ctx, 'logoutall');
    await ctx.http().get('/api/account').set(bearer(u.token)).expect(200);
    await ctx.http().post('/api/account/logout-all').set(bearer(u.token)).expect(200);
    await ctx.http().get('/api/account').set(bearer(u.token)).expect(401);
    await ctx.http().post('/api/auth/refresh').set('X-Client', 'app').send({ refreshToken: u.refreshToken }).expect(401);
  });

  it('password reset: generic response, single-use token, expiry, sessions revoked', async () => {
    const u = await verifiedUser(ctx, 'reset');
    const a = await ctx.http().post('/api/auth/forgot-password').send({ email: u.email }).expect(202);
    const b = await ctx.http().post('/api/auth/forgot-password').send({ email: `ghost-${ctx.stamp}@test.local` }).expect(202);
    expect(a.body).toEqual(b.body);
    const token = tokenFromMail(ctx, u.email);
    await ctx.http().post('/api/auth/reset-password').send({ token, password: 'Neues-Passwort-456' }).expect(200);
    await ctx.http().post('/api/auth/reset-password').send({ token, password: 'Noch-Eins-789x' }).expect(400);
    await ctx.http().get('/api/account').set(bearer(u.token)).expect(401);
    await ctx.http().post('/api/auth/login').send({ email: u.email, password: 'Neues-Passwort-456' }).expect(200);

    await ctx.http().post('/api/auth/forgot-password').send({ email: u.email }).expect(202);
    const expired = tokenFromMail(ctx, u.email);
    await ctx.prisma.verificationToken.updateMany({ where: { userId: u.id, usedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await ctx.http().post('/api/auth/reset-password').send({ token: expired, password: 'Abgelaufen-123x' }).expect(400);
  });

  it('change password requires the current password and signs out other sessions', async () => {
    const u = await verifiedUser(ctx, 'changepw');
    await ctx.http().post('/api/account/password').set(bearer(u.token)).send({ currentPassword: 'falsch', password: 'Anderes-Passwort-1' }).expect(400);
    const res = await ctx.http().post('/api/account/password').set('X-Client', 'app').set(bearer(u.token)).send({ currentPassword: PASSWORD, password: 'Anderes-Passwort-1' }).expect(200);
    await ctx.http().get('/api/account').set(bearer(u.token)).expect(401);
    await ctx.http().get('/api/account').set(bearer(res.body.accessToken)).expect(200);
  });

  it('email change confirms the new address and notifies the old one', async () => {
    const u = await verifiedUser(ctx, 'mailchange');
    const newEmail = `new-${ctx.stamp}@test.local`;
    await ctx.http().post('/api/account/email').set(bearer(u.token)).send({ newEmail, currentPassword: PASSWORD }).expect(202);
    await ctx.http().post('/api/auth/confirm-email-change').send({ token: tokenFromMail(ctx, newEmail) }).expect(200);
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } })).email).toBe(newEmail);
    expect(ctx.mail.outbox.some((m) => m.to === u.email && /geändert/.test(m.subject))).toBe(true);
  });

  it('profile updates cannot change role or status (mass assignment)', async () => {
    const u = await verifiedUser(ctx, 'massassign');
    await ctx.http().patch('/api/account').set(bearer(u.token)).send({ role: 'ADMIN' }).expect(400);
    await ctx.http().patch('/api/account').set(bearer(u.token)).send({ status: 'ACTIVE', emailVerifiedAt: null }).expect(400);
    const ok = await ctx.http().patch('/api/account').set(bearer(u.token)).send({ name: 'Neuer Name', publicPhone: '+49 170 1111111' }).expect(200);
    expect(ok.body.password).toBeUndefined();
    expect(ok.body.mfaSecret).toBeUndefined();
  });

  it('TOTP 2FA: login needs a code; recovery codes work exactly once', async () => {
    const u = await verifiedUser(ctx, 'mfa');
    const setup = await ctx.http().post('/api/account/mfa/setup').set(bearer(u.token)).send({ password: PASSWORD }).expect(200);
    await ctx.http().post('/api/account/mfa/enable').set(bearer(u.token)).send({ code: '000000' }).expect(400);
    const enabled = await ctx.http().post('/api/account/mfa/enable').set(bearer(u.token)).send({ code: authenticator.generate(setup.body.secret) }).expect(200);
    expect(enabled.body.recoveryCodes).toHaveLength(10);
    const stored = await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(stored.mfaSecret).not.toContain(setup.body.secret);

    const step = await ctx.http().post('/api/auth/login').send({ email: u.email, password: PASSWORD }).expect(200);
    expect(step.body.mfaRequired).toBe(true);
    expect(step.body.accessToken).toBeUndefined();
    await ctx.http().post('/api/auth/login/mfa').send({ mfaToken: step.body.mfaToken, code: '123456' }).expect(401);
    const code = enabled.body.recoveryCodes[0];
    await ctx.http().post('/api/auth/login/mfa').send({ mfaToken: step.body.mfaToken, code }).expect(200);
    await ctx.http().post('/api/auth/login/mfa').send({ mfaToken: step.body.mfaToken, code }).expect(401);
  });

  it('staff accounts cannot use admin endpoints without 2FA; normal users never', async () => {
    const user = await verifiedUser(ctx, 'plain');
    await ctx.http().get('/api/admin/dashboard').set(bearer(user.token)).expect(403);
    await ctx.prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
    const noMfa = await ctx.http().get('/api/admin/dashboard').set(bearer(user.token)).expect(403);
    expect(noMfa.body.code).toBe('MFA_REQUIRED');
    const admin = await staffUser(ctx, 'ADMIN', 'realadmin');
    await ctx.http().get('/api/admin/dashboard').set(bearer(admin.token)).expect(200);
    const mod = await staffUser(ctx, 'MODERATOR', 'mod');
    await ctx.http().get('/api/admin/dashboard').set(bearer(mod.token)).expect(200);
    await ctx.http().get('/api/admin/users').set(bearer(mod.token)).expect(403);
  });

  it('suspended users are locked out immediately and staff actions are audited', async () => {
    const admin = await staffUser(ctx, 'ADMIN', 'suspender');
    const victim = await verifiedUser(ctx, 'victim');
    await ctx.http().post(`/api/admin/users/${victim.id}/status`).set(bearer(admin.token)).send({ status: 'SUSPENDED', reason: 'Wiederholter Spam' }).expect(400);
    await ctx.http().post(`/api/admin/users/${victim.id}/status`).set(bearer(admin.token)).send({ status: 'SUSPENDED', reason: 'Wiederholter Spam', until: new Date(Date.now() + 86_400_000).toISOString() }).expect(200);
    await ctx.http().get('/api/account').set(bearer(victim.token)).expect(401);
    const login = await ctx.http().post('/api/auth/login').send({ email: victim.email, password: PASSWORD }).expect(403);
    expect(login.body.code).toBe('ACCOUNT_BLOCKED');
    const audit = await ctx.prisma.auditLog.findFirst({ where: { action: 'admin.user_suspended', targetId: victim.id } });
    expect(audit?.reason).toBe('Wiederholter Spam');
    expect(JSON.stringify(audit)).not.toMatch(/password|token/i);
  });

  it('the last administrator cannot be demoted, blocked or deleted', async () => {
    await ctx.prisma.user.updateMany({ where: { role: 'ADMIN', email: { not: { contains: ctx.stamp } } }, data: { role: 'USER' } });
    await ctx.prisma.user.updateMany({ where: { role: 'ADMIN' }, data: { role: 'USER' } });
    const a1 = await staffUser(ctx, 'ADMIN', 'lastadmin1');
    const a2 = await staffUser(ctx, 'ADMIN', 'lastadmin2');
    await ctx.http().post(`/api/admin/users/${a2.id}/role`).set(bearer(a1.token)).send({ role: 'USER', reason: 'Rollenwechsel Test' }).expect(200);
    // a1 is now the only admin: a self-change is impossible and deleting the account is refused.
    await ctx.http().post(`/api/admin/users/${a1.id}/role`).set(bearer(a1.token)).send({ role: 'USER', reason: 'Selbst' }).expect(400);
    const code = authenticator.generate(a1.secret);
    await ctx.http().post('/api/account/delete').set(bearer(a1.token)).send({ password: PASSWORD, code }).expect(403);
  });
});
