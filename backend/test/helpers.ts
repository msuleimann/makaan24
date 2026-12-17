import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { authenticator } from 'otplib';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';

export interface Ctx {
  app: INestApplication;
  prisma: PrismaService;
  mail: MailService;
  http: () => ReturnType<typeof request>;
  stamp: string;
  /** Letters-only unique tag (long digit runs look like phone numbers to the fraud heuristics). */
  tag: string;
}

export async function createApp(): Promise<Ctx> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
  configureApp(app);
  // Keep one loopback listener per suite so keep-alive sockets remain valid between requests.
  await app.listen(0, '127.0.0.1');
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    app,
    prisma: app.get(PrismaService),
    mail: app.get(MailService),
    http: () => request(app.getHttpServer()),
    stamp,
    tag: Number(stamp).toString(36).replace(/[0-9]/g, (d) => 'abcdefghij'[Number(d)]),
  };
}

export async function cleanup(ctx: Ctx) {
  await ctx.prisma.user.deleteMany({ where: { email: { contains: ctx.stamp } } });
  await ctx.app.close();
}

/** Extracts the token from the last email sent to an address. */
export function tokenFromMail(ctx: Ctx, to: string) {
  const mail = [...ctx.mail.outbox].reverse().find((m) => m.to === to);
  const match = mail?.text.match(/token=([\w-]+)/);
  if (!match) throw new Error(`No token mail for ${to}`);
  return match[1];
}

export const PASSWORD = 'Sicheres-Passwort-123';

/** Registers, verifies and logs in a user. Returns an access token. */
export async function verifiedUser(ctx: Ctx, label: string) {
  const email = `${label}-${ctx.stamp}@test.local`;
  await ctx.http().post('/api/auth/register').send({ name: `${label} Tester`, email, password: PASSWORD, acceptTerms: true, locale: 'de' }).expect(202);
  await ctx.http().post('/api/auth/verify-email').send({ token: tokenFromMail(ctx, email) }).expect(200);
  // Accounts younger than 24h are flagged for review; tests age the account to exercise the normal path.
  await ctx.prisma.user.update({ where: { email }, data: { createdAt: new Date(Date.now() - 3 * 86_400_000) } });
  const res = await ctx.http().post('/api/auth/login').set('X-Client', 'app').send({ email, password: PASSWORD }).expect(200);
  const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
  return { email, id: user.id, token: res.body.accessToken as string, refreshToken: res.body.refreshToken as string };
}

/** Creates a staff account with 2FA enabled and returns an access token. */
export async function staffUser(ctx: Ctx, role: 'ADMIN' | 'MODERATOR', label = role.toLowerCase()) {
  const u = await verifiedUser(ctx, label);
  await ctx.prisma.user.update({ where: { id: u.id }, data: { role } });
  const login = async () => (await ctx.http().post('/api/auth/login').set('X-Client', 'app').send({ email: u.email, password: PASSWORD }).expect(200)).body;
  const first = await login();
  const setup = await ctx.http().post('/api/account/mfa/setup').set('Authorization', `Bearer ${first.accessToken}`).send({ password: PASSWORD }).expect(200);
  await ctx.http().post('/api/account/mfa/enable').set('Authorization', `Bearer ${first.accessToken}`).send({ code: authenticator.generate(setup.body.secret) }).expect(200);
  const step = await login();
  const res = await ctx.http().post('/api/auth/login/mfa').set('X-Client', 'app').send({ mfaToken: step.mfaToken, code: authenticator.generate(setup.body.secret) }).expect(200);
  return { ...u, token: res.body.accessToken as string, secret: setup.body.secret as string };
}

export const jpeg = (w = 800, h = 600, color = '#3366cc') => sharp({ create: { width: w, height: h, channels: 3, background: color } }).jpeg().toBuffer();

/** High-entropy image that stays large after WebP encoding (for quota tests). */
export const noisyJpeg = async () => {
  const w = 1600, h = 1600;
  const raw = Buffer.alloc(w * h * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (Math.random() * 256) | 0;
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
};

export const listingDE = {
  title: 'Helle Wohnung für Tests',
  description: 'Diese Wohnung wird von der automatischen Testsuite erstellt und wieder gelöscht.',
  purpose: 'RENT',
  price: 700,
  currency: 'EUR',
  serviceCharges: 150,
  heatingCosts: 60,
  deposit: 2100,
  area: 60,
  rooms: 2,
  bedrooms: 1,
  bathrooms: 1,
  type: 'APARTMENT',
  countryCode: 'DE',
  country: 'Deutschland',
  city: 'Saarbrücken',
  postalCode: '66123',
  address: 'Teststraße 1',
  energyCertificateType: 'CONSUMPTION',
  energyValue: 120,
  energyCarrier: 'Gas',
  energyClass: 'D',
  constructionYear: 1980,
};

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

/** Creates a published listing with one image for the given user. */
let seq = 0;
export async function publishedListing(ctx: Ctx, token: string, overrides: Record<string, unknown> = {}) {
  // Unique text per listing: identical text by different users is (correctly) flagged as duplicate.
  const unique = `${ctx.tag}${'abcdefghij'[++seq % 10]}${seq}`;
  const body = { ...listingDE, title: `${listingDE.title} ${unique}`, description: `${listingDE.description} Nr. ${unique}`, ...overrides };
  const created = await ctx.http().post('/api/properties').set(bearer(token)).send(body).expect(201);
  await ctx.http().post(`/api/properties/${created.body.id}/images`).set(bearer(token)).attach('images', await jpeg(), { filename: 'a.jpg', contentType: 'image/jpeg' }).expect(201);
  const res = await ctx.http().post(`/api/properties/${created.body.id}/status`).set(bearer(token)).send({ action: 'submit' }).expect(200);
  return res.body as { id: string; status: string };
}
