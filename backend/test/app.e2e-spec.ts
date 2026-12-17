import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * End-to-end tests against a real PostgreSQL database (DATABASE_URL).
 * Each run uses unique emails so it never touches existing data.
 */
describe('Makaan24 API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const stamp = Date.now();
  const owner = { name: 'Owner', email: `owner${stamp}@test.local`, password: 'Passw0rd1', phone: '+49 170 1234567' };
  const other = { name: 'Other', email: `other${stamp}@test.local`, password: 'Passw0rd1' };
  let ownerToken: string;
  let otherToken: string;
  let propertyId: string;
  let jpeg: Buffer;

  const listing = {
    title: 'E2E test apartment',
    description: 'A bright apartment used by the automated test suite.',
    purpose: 'RENT',
    price: 750,
    currency: 'EUR',
    area: 60,
    bedrooms: 2,
    bathrooms: 1,
    type: 'APARTMENT',
    address: 'Teststraße 1',
    city: 'E2E-City',
    country: 'Germany',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app as NestExpressApplication);
    await app.init();
    prisma = app.get(PrismaService);
    jpeg = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#3366cc' } }).jpeg().toBuffer();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: [owner.email, other.email] } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('reports health', async () => {
    const res = await http().get('/api/health').expect(200);
    expect(res.body.database).toBe('up');
  });

  it('registers users and hides password hashes', async () => {
    const res = await http().post('/api/auth/register').send(owner).expect(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.phone).toBe(owner.phone);
    ownerToken = res.body.token;
    otherToken = (await http().post('/api/auth/register').send(other).expect(201)).body.token;
  });

  it('rejects duplicate emails and weak passwords', async () => {
    await http().post('/api/auth/register').send({ ...owner, email: owner.email.toUpperCase() }).expect(409);
    await http().post('/api/auth/register').send({ ...owner, email: `weak${stamp}@t.local`, password: 'short' }).expect(400);
  });

  it('logs in case-insensitively and rejects wrong passwords', async () => {
    await http().post('/api/auth/login').send({ email: owner.email.toUpperCase(), password: owner.password }).expect(200);
    await http().post('/api/auth/login').send({ email: owner.email, password: 'wrong-pass1' }).expect(401);
  });

  it('requires authentication to create a listing', async () => {
    await http().post('/api/properties').send(listing).expect(401);
  });

  it('validates and creates a listing', async () => {
    await http().post('/api/properties').set('Authorization', `Bearer ${ownerToken}`).send({ ...listing, price: -5 }).expect(400);
    await http().post('/api/properties').set('Authorization', `Bearer ${ownerToken}`).send({ ...listing, userId: 'x' }).expect(400);
    const res = await http().post('/api/properties').set('Authorization', `Bearer ${ownerToken}`).send(listing).expect(201);
    propertyId = res.body.id;
    expect(res.body.user.email).toBe(owner.email);
  });

  it('uploads images, strips them to webp and rejects non-images', async () => {
    const res = await http()
      .post(`/api/properties/${propertyId}/images`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('images', jpeg, { filename: 'a.jpg', contentType: 'image/jpeg' })
      .attach('images', jpeg, { filename: 'b.jpg', contentType: 'image/jpeg' })
      .expect(201);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].url).toMatch(/\.webp$/);
    const file = res.body[0].url.split('/uploads/')[1];
    await http().get(`/uploads/${file}`).expect(200).expect('Content-Type', /image\/webp/);

    await http()
      .post(`/api/properties/${propertyId}/images`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('images', Buffer.from('not an image'), { filename: 'x.jpg', contentType: 'image/jpeg' })
      .expect(400);
    await http()
      .post(`/api/properties/${propertyId}/images`)
      .set('Authorization', `Bearer ${otherToken}`)
      .attach('images', jpeg, { filename: 'c.jpg', contentType: 'image/jpeg' })
      .expect(403);
  });

  it('reorders images', async () => {
    const { body } = await http().get(`/api/properties/${propertyId}`).expect(200);
    const reversed = body.images.map((i: { id: string }) => i.id).reverse();
    const res = await http()
      .patch(`/api/properties/${propertyId}/images/order`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ imageIds: reversed })
      .expect(200);
    expect(res.body.map((i: { id: string }) => i.id)).toEqual(reversed);
  });

  it('searches and filters listings', async () => {
    const res = await http().get('/api/properties').query({ city: 'e2e-city', purpose: 'RENT', maxPrice: 1000 }).expect(200);
    expect(res.body.data.some((p: { id: string }) => p.id === propertyId)).toBe(true);
    const none = await http().get('/api/properties').query({ city: 'e2e-city', purpose: 'SALE' }).expect(200);
    expect(none.body.data).toHaveLength(0);
    await http().get('/api/properties').query({ limit: 1000 }).expect(400);
  });

  it('only lets the owner update or delete', async () => {
    await http().patch(`/api/properties/${propertyId}`).set('Authorization', `Bearer ${otherToken}`).send({ price: 1 }).expect(403);
    await http().delete(`/api/properties/${propertyId}`).set('Authorization', `Bearer ${otherToken}`).expect(403);
    const res = await http()
      .patch(`/api/properties/${propertyId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'RENTED' })
      .expect(200);
    expect(res.body.status).toBe('RENTED');
  });

  it('hides unavailable listings from the public but not from the owner', async () => {
    await http().get(`/api/properties/${propertyId}`).expect(404);
    await http().get(`/api/properties/${propertyId}`).set('Authorization', `Bearer ${ownerToken}`).expect(200);
    const mine = await http().get('/api/properties/mine').set('Authorization', `Bearer ${ownerToken}`).expect(200);
    expect(mine.body).toHaveLength(1);
  });

  it('deletes a listing together with its image files', async () => {
    const { body } = await http().get(`/api/properties/${propertyId}`).set('Authorization', `Bearer ${ownerToken}`);
    const file = body.images[0].url.split('/uploads/')[1];
    await http().delete(`/api/properties/${propertyId}`).set('Authorization', `Bearer ${ownerToken}`).expect(200);
    await http().get(`/uploads/${file}`).expect(404);
    expect(() => readFileSync(join(process.env.UPLOAD_DIR || 'uploads', file))).toThrow();
  });
});
