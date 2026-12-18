import { bearer, cleanup, createApp, Ctx, publishedListing, verifiedUser } from './helpers';

/**
 * Markets and places: the journeys from the design brief.
 *  - Someone in Berlin searches (Arabic UI) a flat for sale in Mezzeh, Damascus, up to 80,000 USD, and shares the link;
 *    the same link on a German device must return the same listings.
 *  - Someone in Syria searches a rental flat in Berlin in EUR.
 */
describe('markets and places (e2e)', () => {
  let ctx: Ctx;
  let owner: { token: string };
  const syria = { countryCode: 'SY', country: 'سوريا', currency: 'USD', serviceCharges: undefined, heatingCosts: undefined, deposit: undefined, energyCertificateType: undefined, energyValue: undefined, energyCarrier: undefined, energyClass: undefined, constructionYear: undefined, postalCode: undefined };

  beforeAll(async () => {
    ctx = await createApp();
    owner = await verifiedUser(ctx, 'places');
  });
  afterAll(() => cleanup(ctx));

  it('lists only enabled markets with their currencies', async () => {
    const res = await ctx.http().get('/api/markets').expect(200);
    expect(res.body.map((m: { code: string }) => m.code).sort()).toEqual(['DE', 'SY']);
    expect(res.body.find((m: { code: string }) => m.code === 'DE').currencies).toEqual(['EUR']);
  });

  it('suggests places in any language and keeps same-named places apart', async () => {
    const ar = await ctx.http().get('/api/places').query({ q: 'المزة', locale: 'ar' }).expect(200);
    expect(ar.body[0]).toMatchObject({ key: 'sy-damascus-mezzeh', name: 'المزة', context: 'المزة، دمشق، سوريا' });
    const latin = await ctx.http().get('/api/places').query({ q: 'mezz', locale: 'de' }).expect(200);
    expect(latin.body[0]).toMatchObject({ key: 'sy-damascus-mezzeh', context: 'Mezzeh, Damaskus, Syrien' });
    const ghouta = await ctx.http().get('/api/places').query({ q: 'الغوطة', locale: 'en' }).expect(200);
    expect(ghouta.body.map((p: { key: string }) => p.key)).toContain('sy-homs-ghouta-homs');
    const onlyDe = await ctx.http().get('/api/places').query({ q: 'ber', country: 'DE', locale: 'ar' }).expect(200);
    expect(onlyDe.body.every((p: { countryCode: string }) => p.countryCode === 'DE')).toBe(true);
    await ctx.http().get('/api/places/xx-nowhere').expect(404);
  });

  it('Berlin → Mezzeh journey: the shared link returns the same listings regardless of language', async () => {
    const cheap = await publishedListing(ctx, owner.token, { ...syria, city: 'دمشق', district: 'المزة', purpose: 'SALE', price: 76000, area: 120 });
    const tooExpensive = await publishedListing(ctx, owner.token, { ...syria, city: 'Damascus', district: 'Mezzeh', purpose: 'SALE', price: 95000 });
    const otherDistrict = await publishedListing(ctx, owner.token, { ...syria, city: 'دمشق', district: 'المالكي', purpose: 'SALE', price: 70000 });
    const inSyp = await publishedListing(ctx, owner.token, { ...syria, city: 'دمشق', district: 'المزة', purpose: 'SALE', price: 70000, currency: 'SYP' });
    for (const l of [cheap, tooExpensive, otherDistrict, inSyp]) expect(l.status).toBe('PUBLISHED');

    // The link carries keys and plain values only – no language-dependent text.
    const link = { place: 'sy-damascus-mezzeh', purpose: 'SALE', currency: 'USD', maxPrice: '٨٠٬٠٠٠' };
    const fromArabic = await ctx.http().get('/api/properties').set('Accept-Language', 'ar').query(link).expect(200);
    const fromGerman = await ctx.http().get('/api/properties').set('Accept-Language', 'de').query({ ...link, maxPrice: '80.000' }).expect(200);
    const ids = (r: { body: { data: { id: string }[] } }) => r.body.data.map((d) => d.id).sort();
    expect(ids(fromArabic)).toEqual(ids(fromGerman));
    expect(ids(fromArabic)).toContain(cheap.id);
    expect(ids(fromArabic)).not.toContain(tooExpensive.id);
    expect(ids(fromArabic)).not.toContain(otherDistrict.id);
    expect(ids(fromArabic)).not.toContain(inSyp.id); // never compares USD with SYP
    const hit = fromArabic.body.data.find((d: { id: string }) => d.id === cheap.id);
    expect(hit.placeNames).toEqual({ ar: 'المزة، دمشق', de: 'Mezzeh, Damaskus', en: 'Mezzeh, Damascus' });
    expect(hit.pricePerSqm).toBe(Math.round(76000 / 120));
    // Free text in another language finds the place too.
    const text = await ctx.http().get('/api/properties').query({ q: 'Mezzeh' }).expect(200);
    expect(ids(text)).toContain(cheap.id);
  });

  it('Syria → Berlin journey: rental flats in Berlin priced in EUR', async () => {
    const flat = await publishedListing(ctx, owner.token, { city: 'Berlin', district: 'Neukölln', postalCode: '12043' });
    const res = await ctx.http().get('/api/properties').query({ place: 'de-berlin', purpose: 'RENT', currency: 'EUR', maxPrice: '1000' }).expect(200);
    expect(res.body.data.map((d: { id: string }) => d.id)).toContain(flat.id);
    const syp = await ctx.http().get('/api/properties').query({ place: 'de-berlin', purpose: 'RENT', currency: 'SYP' }).expect(200);
    expect(syp.body.data.map((d: { id: string }) => d.id)).not.toContain(flat.id);
    const mine = await ctx.http().get(`/api/properties/${flat.id}`).set(bearer(owner.token)).expect(200);
    expect(mine.body.place).toEqual({ regionKey: 'de-r-berlin', cityKey: 'de-berlin', districtKey: 'de-berlin-neukoelln' });
  });

  it('rejects mixed-up places and currencies instead of guessing', async () => {
    const mismatch = await ctx.http().get('/api/properties').query({ place: 'de-berlin', countryCode: 'SY' }).expect(400);
    expect(mismatch.body.code).toBe('PLACE_COUNTRY_MISMATCH');
    await ctx.http().get('/api/properties').query({ place: 'sy-nowhere' }).expect(400);
    const noCurrency = await ctx.http().get('/api/properties').query({ place: 'de-berlin', maxPrice: 900 }).expect(400);
    expect(noCurrency.body.code).toBe('CURRENCY_REQUIRED');
    const wrong = await ctx.http().post('/api/properties').set(bearer(owner.token)).send({ ...(await import('./helpers')).listingDE, currency: 'USD' }).expect(400);
    expect(wrong.body.code).toBe('CURRENCY_NOT_ALLOWED');
  });
});
