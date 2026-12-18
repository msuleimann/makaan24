import { EngagementService } from '../src/engagement/engagement.module';
import { bearer, cleanup, createApp, Ctx, publishedListing, verifiedUser } from './helpers';

/**
 * Discovery features from design batch 3: map search (with the list as the text alternative),
 * saved-search alerts with a working link and a signed one-click stop, recorded price history,
 * and aggregated advertiser numbers.
 */
describe('map search, alerts, price history, advertiser stats (e2e)', () => {
  let ctx: Ctx;
  let owner: { token: string; id: string };
  let other: { token: string };
  const berlinBox = '13.08,52.33,13.77,52.68';

  beforeAll(async () => {
    ctx = await createApp();
    owner = await verifiedUser(ctx, 'discovery');
    other = await verifiedUser(ctx, 'discovery-other');
  });
  afterAll(() => cleanup(ctx));

  it('map area filter: district centre, own rounded position, nothing outside – the list and the map agree', async () => {
    const neukoelln = await publishedListing(ctx, owner.token, { city: 'Berlin', district: 'Neukölln', postalCode: '12043' });
    const hamburg = await publishedListing(ctx, owner.token, { city: 'Hamburg', district: 'Altona', postalCode: '22765' });
    // Own position (rounded) wins over the city: placed in Berlin although the text says Hamburg.
    const pinned = await publishedListing(ctx, owner.token, { city: 'Hamburg', postalCode: '20095', lat: 52.5208, lng: 13.4094 });
    const q = { q: ctx.tag, bbox: berlinBox };

    const list = await ctx.http().get('/api/properties').query(q).expect(200);
    const ids = list.body.data.map((d: { id: string }) => d.id);
    expect(ids).toEqual(expect.arrayContaining([neukoelln.id, pinned.id]));
    expect(ids).not.toContain(hamburg.id);

    const map = await ctx.http().get('/api/properties/map').query(q).expect(200);
    const byId = Object.fromEntries(map.body.points.map((p: { id: string }) => [p.id, p]));
    expect(Object.keys(byId).sort()).toEqual([...ids].sort());
    expect(byId[neukoelln.id]).toMatchObject({ precision: 'district', lat: 52.44, lng: 13.445 });
    expect(byId[pinned.id].precision).toBe('approx');
    // Rounded, never the exact coordinates that were sent.
    expect(byId[pinned.id].lat).not.toBe(52.5208);
    expect(map.body.points[0]).not.toHaveProperty('address');

    const detail = await ctx.http().get(`/api/properties/${hamburg.id}`).expect(200);
    expect(detail.body.map).toEqual({ lat: 53.555, lng: 9.9, precision: 'district' });

    await ctx.http().get('/api/properties').query({ bbox: '13.7,52.3,13.1,52.6' }).expect(400); // west > east
    await ctx.http().get('/api/properties').query({ bbox: 'Berlin' }).expect(400);
  });

  it('price history lists only real changes after publication, in the listing currency', async () => {
    const created = await ctx.http().post('/api/properties').set(bearer(owner.token))
      .send({ title: `Preisverlauf ${ctx.tag}`, description: `Wohnung für den Preisverlauf-Test ${ctx.tag} mit ausreichend Text.`, purpose: 'SALE', price: 300000, currency: 'EUR', area: 80, rooms: 3, bedrooms: 2, bathrooms: 1, type: 'APARTMENT', countryCode: 'DE', country: 'Deutschland', city: 'Saarbrücken', postalCode: '66111', address: 'Testweg 2', energyCertificateType: 'DEMAND', energyValue: 90, energyCarrier: 'Gas', energyClass: 'C' })
      .expect(201);
    // A change while still a draft is not history.
    await ctx.http().patch(`/api/properties/${created.body.id}`).set(bearer(owner.token)).send({ price: 295000 }).expect(200);
    const listing = await publishedListing(ctx, owner.token, { price: 900 });
    await ctx.http().patch(`/api/properties/${listing.id}`).set(bearer(owner.token)).send({ price: 850 }).expect(200);
    await ctx.http().patch(`/api/properties/${listing.id}`).set(bearer(owner.token)).send({ title: `Neuer Titel ohne Preisänderung ${ctx.tag}` }).expect(200);

    const draft = await ctx.http().get(`/api/properties/${created.body.id}`).set(bearer(owner.token)).expect(200);
    expect(draft.body.priceHistory).toEqual([]);
    const mine = await ctx.http().get(`/api/properties/${listing.id}`).set(bearer(owner.token)).expect(200);
    expect(mine.body.priceHistory).toHaveLength(1);
    expect(mine.body.priceHistory[0]).toMatchObject({ oldPrice: 900, newPrice: 850, oldCurrency: 'EUR', newCurrency: 'EUR' });
  });

  it('saved-search alert: the mail opens the same filters; the signed link stops it without login, a forged one does not', async () => {
    const saved = await ctx.http().post('/api/saved-searches').set(bearer(other.token))
      .send({ name: 'Neukölln', params: { countryCode: 'DE', place: 'de-berlin-neukoelln', purpose: 'RENT' }, alertsEnabled: true })
      .expect(201);
    await new Promise((r) => setTimeout(r, 20));
    await publishedListing(ctx, owner.token, { city: 'Berlin', district: 'Neukölln', postalCode: '12045' });
    const otherEmail = (await ctx.prisma.user.findFirstOrThrow({ where: { savedSearches: { some: { id: saved.body.id } } } })).email;
    await ctx.app.get(EngagementService).runAlerts();

    const mail = [...ctx.mail.outbox].reverse().find((m) => m.to === otherEmail);
    expect(mail).toBeDefined();
    expect(mail!.text).toContain('/search/?country=DE&place=de-berlin-neukoelln&purpose=RENT');
    const stop = /\/alerts\/stop\/\?id=([0-9a-f-]+)&sig=([A-Za-z0-9_-]+)/.exec(mail!.text);
    expect(stop?.[1]).toBe(saved.body.id);
    expect(mail!.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');

    await ctx.http().post(`/api/saved-searches/${saved.body.id}/unsubscribe`).query({ sig: 'forged' }).expect(404);
    await ctx.http().get(`/api/saved-searches/${saved.body.id}/unsubscribe`).query({ sig: stop![2] }).expect(404); // GET never changes anything
    const res = await ctx.http().post(`/api/saved-searches/${saved.body.id}/unsubscribe`).query({ sig: stop![2] }).expect(200);
    expect(res.body).toEqual({ stopped: true, name: 'Neukölln' });
    const after = await ctx.http().get('/api/saved-searches').set(bearer(other.token)).expect(200);
    expect(after.body.find((s: { id: string }) => s.id === saved.body.id).alertsEnabled).toBe(false);
  });

  it('advertiser stats are aggregated and only for the own listings', async () => {
    const listing = await publishedListing(ctx, owner.token);
    await ctx.http().put(`/api/favorites/${listing.id}`).set(bearer(other.token)).expect(200);
    const stats = await ctx.http().get('/api/properties/mine/stats').set(bearer(owner.token)).expect(200);
    expect(stats.body.listings.PUBLISHED).toBeGreaterThanOrEqual(4);
    expect(stats.body.favorites).toBe(1);
    expect(stats.body).toHaveProperty('views30d');
    expect(Array.isArray(stats.body.viewsDaily)).toBe(true);
    expect(JSON.stringify(stats.body)).not.toMatch(/@|email/);
    const theirs = await ctx.http().get('/api/properties/mine/stats').set(bearer(other.token)).expect(200);
    expect(theirs.body.favorites).toBe(0);
    await ctx.http().get('/api/properties/mine/stats').expect(401);
  });
});
