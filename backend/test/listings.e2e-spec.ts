import { readdirSync } from 'fs';
import { bearer, cleanup, createApp, Ctx, jpeg, listingDE, noisyJpeg, PASSWORD, publishedListing, staffUser, verifiedUser } from './helpers';
import { PropertiesService } from '../src/properties/properties.service';

describe('Listings, privacy & images (e2e)', () => {
  let ctx: Ctx;
  let owner: Awaited<ReturnType<typeof verifiedUser>>;
  let other: Awaited<ReturnType<typeof verifiedUser>>;

  beforeAll(async () => {
    ctx = await createApp();
    owner = await verifiedUser(ctx, 'owner');
    other = await verifiedUser(ctx, 'other');
    await ctx.http().patch('/api/account').set(bearer(owner.token)).send({ publicPhone: '+49 170 2222222', phone: '+49 170 9999999' }).expect(200);
  });
  afterAll(() => cleanup(ctx));

  it('new listings start as drafts and are invisible to the public', async () => {
    const res = await ctx.http().post('/api/properties').set(bearer(owner.token)).send(listingDE).expect(201);
    expect(res.body.status).toBe('DRAFT');
    await ctx.http().get(`/api/properties/${res.body.id}`).expect(404);
    await ctx.http().get(`/api/properties/${res.body.id}`).set(bearer(other.token)).expect(404);
    await ctx.http().get(`/api/properties/${res.body.id}`).set(bearer(owner.token)).expect(200);
  });

  it('enforces German mandatory information before publishing', async () => {
    const { energyCertificateType: _e, serviceCharges: _s, ...incomplete } = listingDE;
    const res = await ctx.http().post('/api/properties').set(bearer(owner.token)).send(incomplete).expect(201);
    const submit = await ctx.http().post(`/api/properties/${res.body.id}/status`).set(bearer(owner.token)).send({ action: 'submit' }).expect(400);
    expect(submit.body.missing).toEqual(expect.arrayContaining(['images', 'serviceCharges', 'energyCertificateType']));
  });

  it('non-residential German listings need heat and electricity values separately (§ 87 GEG/GModG)', async () => {
    const office = { ...listingDE, type: 'OFFICE', purpose: 'RENT', energyCertificateType: 'DEMAND', energyValue: 95, energyCarrier: 'Gas', constructionYear: undefined, energyClass: undefined };
    const res = await ctx.http().post('/api/properties').set(bearer(owner.token)).send(office).expect(201);
    const submit = await ctx.http().post(`/api/properties/${res.body.id}/status`).set(bearer(owner.token)).send({ action: 'submit' }).expect(400);
    expect(submit.body.missing).toContain('energyValueElectricity');
    expect(submit.body.missing).not.toContain('constructionYear');
    const upd = await ctx.http().patch(`/api/properties/${res.body.id}`).set(bearer(owner.token)).send({ energyValueElectricity: 41.5 }).expect(200);
    expect(upd.body.energy).toMatchObject({ value: 95, valueElectricity: 41.5, certificateType: 'DEMAND' });
  });

  it('international phone independent of the property country; WhatsApp only with consent', async () => {
    const u = await verifiedUser(ctx, 'phoneintl');
    await ctx.http().patch('/api/account').set(bearer(u.token)).send({ publicPhone: '0170 1234567' }).expect(400);
    await ctx.http().patch('/api/account').set(bearer(u.token)).send({ publicPhone: '+963 944 123456' }).expect(200);
    // A Syrian number on a listing in Germany is fine.
    const p = await publishedListing(ctx, u.token, { showPhone: true });
    const pub = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    expect(pub.body.advertiser.phone).toBe('+963 944 123456');
    expect(pub.body.advertiser.whatsapp).toBe(false);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(u.token)).send({ showWhatsapp: true }).expect(200);
    expect((await ctx.http().get(`/api/properties/${p.id}`).expect(200)).body.advertiser.whatsapp).toBe(true);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(u.token)).send({ showPhone: false }).expect(200);
    const hidden = (await ctx.http().get(`/api/properties/${p.id}`).expect(200)).body.advertiser;
    expect(hidden).toMatchObject({ phone: null, whatsapp: false });
  });

  it('public responses never expose email, private phone or exact address', async () => {
    const p = await publishedListing(ctx, owner.token);
    expect(p.status).toBe('PUBLISHED');
    const pub = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    const text = JSON.stringify(pub.body);
    expect(text).not.toContain(owner.email);
    expect(text).not.toContain('9999999');
    expect(text).not.toContain('Teststraße 1');
    expect(text).not.toContain('2222222'); // phone only when opted in per listing
    expect(pub.body.address).toBeNull();
    expect(pub.body.totalRent).toBe(910);
    expect(pub.body.energy.class).toBe('D');
    expect(pub.body.advertiser.name).toBe('owner T.');

    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(owner.token)).send({ showPhone: true, showExactAddress: true }).expect(200);
    const opted = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    expect(opted.body.advertiser.phone).toBe('+49 170 2222222');
    expect(opted.body.address).toBe('Teststraße 1');
  });

  it('stores only approximate coordinates', async () => {
    const res = await ctx.http().post('/api/properties').set(bearer(owner.token)).send({ ...listingDE, lat: 49.234567, lng: 6.996789 }).expect(201);
    const row = await ctx.prisma.property.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.latApprox).toBe(49.235);
    expect(row.lngApprox).toBe(6.995);
  });

  it('other users cannot modify, delete, upload to or transition a listing', async () => {
    const p = await publishedListing(ctx, owner.token);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(other.token)).send({ price: 1 }).expect(403);
    await ctx.http().delete(`/api/properties/${p.id}`).set(bearer(other.token)).expect(403);
    await ctx.http().post(`/api/properties/${p.id}/status`).set(bearer(other.token)).send({ action: 'pause' }).expect(403);
    await ctx.http().post(`/api/properties/${p.id}/images`).set(bearer(other.token)).attach('images', await jpeg(), { filename: 'x.jpg', contentType: 'image/jpeg' }).expect(403);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(owner.token)).send({ status: 'PUBLISHED' }).expect(400);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(owner.token)).send({ userId: other.id }).expect(400);
  });

  it('images of unpublished listings need a signed URL; public images are cacheable', async () => {
    const p = await publishedListing(ctx, owner.token);
    const pub = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    const publicUrl = new URL(pub.body.images[0].url).pathname;
    const img = await ctx.http().get(publicUrl).expect(200);
    expect(img.headers['content-type']).toMatch(/image\/webp/);
    expect(img.headers['cache-control']).toMatch(/public/);
    // Smaller copies for cards and data-saver mode: same access rules, fixed widths only.
    const small = await ctx.http().get(`${publicUrl}?w=480`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); }).expect(200);
    const meta = await (await import('sharp')).default(small.body as Buffer).metadata();
    expect(meta.width).toBeLessThanOrEqual(480);
    await ctx.http().get(`${publicUrl}?w=7`).expect(200); // unknown width → original, nothing generated

    await ctx.http().post(`/api/properties/${p.id}/status`).set(bearer(owner.token)).send({ action: 'pause' }).expect(200);
    await ctx.http().get(publicUrl).expect(404);
    await ctx.http().get(`${publicUrl}?w=480`).expect(404);
    const mine = await ctx.http().get(`/api/properties/${p.id}`).set(bearer(owner.token)).expect(200);
    const signed = new URL(mine.body.images[0].url);
    await ctx.http().get(signed.pathname + signed.search).expect(200).expect('Cache-Control', /no-store/);
    await ctx.http().get(`${signed.pathname}?exp=${signed.searchParams.get('exp')}&sig=forged`).expect(404);
    await ctx.http().get('/api/media/..%2F..%2Fetc%2Fpasswd').expect(404);
  });

  it('rejects files that are not images, tiny images and too many images', async () => {
    const res = await ctx.http().post('/api/properties').set(bearer(owner.token)).send(listingDE).expect(201);
    const url = `/api/properties/${res.body.id}/images`;
    await ctx.http().post(url).set(bearer(owner.token)).attach('images', Buffer.from('#!/bin/sh\nrm -rf /'), { filename: 'x.jpg', contentType: 'image/jpeg' }).expect(400);
    await ctx.http().post(url).set(bearer(owner.token)).attach('images', Buffer.from('MZ\x90\x00'), { filename: 'x.exe', contentType: 'application/octet-stream' }).expect(400);
    await ctx.http().post(url).set(bearer(owner.token)).attach('images', await jpeg(50, 50), { filename: 't.jpg', contentType: 'image/jpeg' }).expect(400);
    const many = ctx.http().post(url).set(bearer(owner.token));
    for (let i = 0; i < 5; i++) void many.attach('images', await jpeg(), { filename: `${i}.jpg`, contentType: 'image/jpeg' });
    await many.expect(400);
  });

  it('concurrent uploads cannot exceed the per-listing image limit (4 in tests)', async () => {
    const res = await ctx.http().post('/api/properties').set(bearer(owner.token)).send(listingDE).expect(201);
    const url = `/api/properties/${res.body.id}/images`;
    const img = await jpeg();
    const upload = () => ctx.http().post(url).set(bearer(owner.token)).attach('images', img, { filename: 'a.jpg', contentType: 'image/jpeg' }).attach('images', img, { filename: 'b.jpg', contentType: 'image/jpeg' });
    const results = await Promise.all([upload(), upload(), upload(), upload()]);
    expect(results.filter((r) => r.status === 201).length).toBe(2);
    expect(await ctx.prisma.propertyImage.count({ where: { propertyId: res.body.id } })).toBe(4);
  });

  it('enforces the per-account storage quota (3 MB in tests)', async () => {
    const u = await verifiedUser(ctx, 'quota');
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) {
      const p = await ctx.http().post('/api/properties').set(bearer(u.token)).send(listingDE).expect(201);
      const r = await ctx.http().post(`/api/properties/${p.body.id}/images`).set(bearer(u.token))
        .attach('images', await noisyJpeg(), { filename: 'n1.jpg', contentType: 'image/jpeg' })
        .attach('images', await noisyJpeg(), { filename: 'n2.jpg', contentType: 'image/jpeg' });
      statuses.push(r.status);
    }
    expect(statuses).toContain(413);
  });

  it('deleting a listing removes its files; orphaned files are cleaned up', async () => {
    const p = await publishedListing(ctx, owner.token);
    const before = readdirSync(process.env.UPLOAD_DIR!).length;
    await ctx.http().delete(`/api/properties/${p.id}`).set(bearer(owner.token)).expect(200);
    expect(readdirSync(process.env.UPLOAD_DIR!).length).toBe(before - 1);
  });

  it('search: currency is required for price filters; Arabic and German spellings match', async () => {
    await ctx.http().get('/api/properties').query({ minPrice: 100 }).expect(400);
    await ctx.http().get('/api/properties').query({ sort: 'price_asc' }).expect(400);
    await ctx.http().get('/api/properties').query({ currency: 'EUR', minPrice: 500, maxPrice: 100 }).expect(400);
    await ctx.http().get('/api/properties').query({ limit: 1000 }).expect(400);

    const city = `اللاذقية${ctx.tag}`;
    await publishedListing(ctx, owner.token, { countryCode: 'SY', country: 'سوريا', city, currency: 'USD', purpose: 'SALE', price: 50000, commission: undefined, title: `فيلا ${ctx.tag}`, description: 'وصف تجريبي طويل بما يكفي لاختبار البحث والتطبيع.' });
    const normalized = await ctx.http().get('/api/properties').query({ q: `اللاذقيه${ctx.tag}` }).expect(200);
    expect(normalized.body.meta.total).toBe(1);

    await publishedListing(ctx, owner.token, { city: 'Saarbrücken', title: `Wohnung Saarbrücken ${ctx.tag}` });
    const umlaut = await ctx.http().get('/api/properties').query({ q: `saarbruecken ${ctx.tag}` }).expect(200);
    expect(umlaut.body.meta.total).toBeGreaterThanOrEqual(1);

    const priced = await ctx.http().get('/api/properties').query({ currency: 'EUR', maxPrice: 700, minPrice: 700, q: ctx.tag }).expect(200);
    expect(priced.body.data.every((p: { currency: string; price: number }) => p.currency === 'EUR' && p.price === 700)).toBe(true);
  });

  it('risky listings go to human review; staff approve or reject with reasons', async () => {
    const fresh = await verifiedUser(ctx, 'fresh');
    await ctx.prisma.user.update({ where: { id: fresh.id }, data: { createdAt: new Date() } });
    const p = await publishedListing(ctx, fresh.token, { description: 'Bitte Kaution vorab per Western Union überweisen, dann Schlüssel per Post.' });
    expect(p.status).toBe('PENDING_REVIEW');
    await ctx.http().get(`/api/properties/${p.id}`).expect(404);
    const mod = await staffUser(ctx, 'MODERATOR', 'reviewer');
    const queue = await ctx.http().get('/api/admin/listings').set(bearer(mod.token)).expect(200);
    const item = queue.body.items.find((i: { id: string }) => i.id === p.id);
    expect(item.reviewFlags).toEqual(expect.arrayContaining(['new_account', 'suspicious_text']));
    await ctx.http().post(`/api/admin/listings/${p.id}/moderate`).set(bearer(mod.token)).send({ decision: 'reject' }).expect(400);
    await ctx.http().post(`/api/admin/listings/${p.id}/moderate`).set(bearer(mod.token)).send({ decision: 'reject', reason: 'Vorkasse-Betrugsmuster' }).expect(200);
    const n = await ctx.http().get('/api/notifications').set(bearer(fresh.token)).expect(200);
    expect(n.body.items[0].type).toBe('listing.rejected');
  });

  it('lifecycle: pause, resume, sold, renew, expiry, invalid transitions', async () => {
    const p = await publishedListing(ctx, owner.token);
    const t = (action: string, code = 200) => ctx.http().post(`/api/properties/${p.id}/status`).set(bearer(owner.token)).send({ action }).expect(code);
    await t('resume', 400);
    await t('pause');
    await t('resume');
    await ctx.prisma.property.update({ where: { id: p.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await ctx.app.get(PropertiesService).expireListings();
    await ctx.http().get(`/api/properties/${p.id}`).expect(404);
    const renewed = await t('renew');
    expect(renewed.body.status).toBe('PUBLISHED');
    await t('markRented');
    await ctx.http().get(`/api/properties/${p.id}`).expect(404);
    await t('pause', 400);
  });

  it('records privacy-friendly aggregated views', async () => {
    const p = await publishedListing(ctx, owner.token);
    await ctx.http().post(`/api/properties/${p.id}/view`).expect(200);
    await ctx.http().post(`/api/properties/${p.id}/view`).expect(200);
    const mine = await ctx.http().get(`/api/properties/${p.id}`).set(bearer(owner.token)).expect(200);
    expect(mine.body.stats.views30d).toBe(2);
    const row = await ctx.prisma.propertyViewDaily.findFirstOrThrow({ where: { propertyId: p.id } });
    expect(Object.keys(row).sort()).toEqual(['count', 'day', 'propertyId']);
  });

  it('account export contains own data but no secrets; deletion removes data and files', async () => {
    const u = await verifiedUser(ctx, 'gdpr');
    const p = await publishedListing(ctx, u.token);
    const exp = await ctx.http().get('/api/account/export').set(bearer(u.token)).expect(200);
    expect(exp.body.properties).toHaveLength(1);
    expect(JSON.stringify(exp.body)).not.toMatch(/"password"|tokenHash|mfaSecret|codeHash/);
    const files = readdirSync(process.env.UPLOAD_DIR!).length;
    await ctx.http().post('/api/account/delete').set(bearer(u.token)).send({ password: 'falsch' }).expect(400);
    await ctx.http().post('/api/account/delete').set(bearer(u.token)).send({ password: PASSWORD }).expect(200);
    expect(await ctx.prisma.user.count({ where: { id: u.id } })).toBe(0);
    expect(await ctx.prisma.property.count({ where: { id: p.id } })).toBe(0);
    expect(readdirSync(process.env.UPLOAD_DIR!).length).toBe(files - 1);
  });
});
