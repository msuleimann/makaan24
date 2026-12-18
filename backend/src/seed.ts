/**
 * Reference data (amenities) and search-index backfill. Safe to run on every start, also in production.
 *   node dist/seed.js          -> amenities + backfill
 *   node dist/seed.js --demo   -> additionally a demo account with sample listings (refused outside development)
 */
import * as argon2 from 'argon2';
import { randomBytes, randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join, resolve } from 'path';
import sharp from 'sharp';
import { connect } from './cli/db';
import { buildSearchText } from './common/search-text';
import { courtyardSvg, facadeSvg, roomSvg } from './demo-images';
import { Prisma } from './generated/prisma/client';
import { PlacesService } from './places/places.service';

export const FEATURE_KEYS = [
  'parking', 'elevator', 'balcony', 'garden', 'pool', 'furnished', 'air_conditioning', 'central_heating',
  'solar_power', 'generator', 'security', 'storage', 'sea_view', 'pets_allowed', 'barrier_free', 'fitted_kitchen',
];

async function demoImage(dir: string, svg: string) {
  const { data, info } = await sharp(Buffer.from(svg)).resize(1200, 800).webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
  const storageKey = `${randomUUID()}.webp`;
  await writeFile(join(dir, storageKey), data);
  return { storageKey, width: info.width, height: info.height, bytes: info.size };
}

type Sample = Omit<Prisma.PropertyCreateInput, 'user' | 'searchText' | 'images' | 'features'> & { f: string[] };

/** Synthetic sample listings for local development and demos (always flagged isDemo and labelled in the UI). */
const DEMO: Sample[] = [
  { title: 'شقة مشمسة في المزة، طابق ثالث', description: 'أربع غرف مع صالون واسع وشرفتين، قريبة من أوتوستراد المزة والخدمات. طاقة شمسية للمياه الساخنة. بيانات تجريبية.', purpose: 'SALE', price: 78000, currency: 'USD', area: 140, rooms: 4, bedrooms: 3, bathrooms: 2, type: 'APARTMENT', address: 'شارع تجريبي 12', district: 'المزة', city: 'دمشق', countryCode: 'SY', country: 'سوريا', constructionYear: 2008, f: ['elevator', 'balcony', 'solar_power'] },
  { title: 'شقة عائلية في المزة فيلات غربية', description: 'شقة بتشطيب جيد في بناء هادئ، موقف سيارة خاص ومولدة للبناء. بيانات تجريبية.', purpose: 'SALE', price: 120000, currency: 'USD', area: 180, rooms: 5, bedrooms: 3, bathrooms: 2, type: 'APARTMENT', address: 'شارع تجريبي 4', district: 'المزة', city: 'دمشق', countryCode: 'SY', country: 'سوريا', f: ['parking', 'generator', 'elevator'] },
  { title: 'شقة صغيرة للإيجار في المزة', description: 'غرفة نوم وصالون، مفروشة بالكامل، مناسبة لطالب أو موظف. بيانات تجريبية.', purpose: 'RENT', price: 300, currency: 'USD', area: 65, rooms: 2, bedrooms: 1, bathrooms: 1, type: 'APARTMENT', address: 'شارع تجريبي 9', district: 'المزة', city: 'دمشق', countryCode: 'SY', country: 'سوريا', f: ['furnished', 'balcony'] },
  { title: 'بيت عربي مرمم في باب توما', description: 'بيت دمشقي قديم بفسحة سماوية وبحرة، مرمم مع الحفاظ على العناصر الأصلية. بيانات تجريبية.', purpose: 'SALE', price: 210000, currency: 'USD', area: 220, rooms: 6, bedrooms: 4, bathrooms: 3, type: 'HOUSE', address: 'حارة تجريبية', district: 'باب توما', city: 'دمشق', countryCode: 'SY', country: 'سوريا', constructionYear: 1890, f: ['garden', 'storage'] },
  { title: 'شقة في كفرسوسة بالليرة السورية', description: 'ثلاث غرف، قريبة من المدارس والأسواق. السعر بالليرة السورية. بيانات تجريبية.', purpose: 'SALE', price: 1150000000, currency: 'SYP', area: 120, rooms: 3, bedrooms: 2, bathrooms: 1, type: 'APARTMENT', address: 'شارع تجريبي 21', district: 'كفرسوسة', city: 'دمشق', countryCode: 'SY', country: 'سوريا', f: ['elevator'] },
  { title: 'شقة للإيجار في جرمانا', description: 'شقة نظيفة في طابق أول، قريبة من المواصلات. بيانات تجريبية.', purpose: 'RENT', price: 2500000, currency: 'SYP', area: 90, rooms: 3, bedrooms: 2, bathrooms: 1, type: 'APARTMENT', address: 'شارع تجريبي 2', city: 'جرمانا', countryCode: 'SY', country: 'سوريا', f: ['balcony'] },
  { title: 'محل تجاري في حلب الجديدة', description: 'محل على شارع رئيسي بواجهة زجاجية، مناسب لمختلف الأنشطة التجارية. بيانات تجريبية.', purpose: 'RENT', price: 3500000, currency: 'SYP', area: 80, bedrooms: 0, bathrooms: 1, type: 'COMMERCIAL', address: 'الشارع الرئيسي', district: 'حلب الجديدة', city: 'حلب', countryCode: 'SY', country: 'سوريا', f: ['storage', 'generator'] },
  { title: 'شقة قريبة من البحر في اللاذقية', description: 'إطلالة جزئية على البحر في حي الزراعة، شرفة واسعة. بيانات تجريبية.', purpose: 'SALE', price: 65000, currency: 'USD', area: 115, rooms: 4, bedrooms: 3, bathrooms: 1, type: 'APARTMENT', address: 'شارع تجريبي 6', district: 'الزراعة', city: 'اللاذقية', countryCode: 'SY', country: 'سوريا', f: ['sea_view', 'balcony'] },
  { title: 'شقة في الغوطة بحمص', description: 'حي الغوطة في مدينة حمص، شقة بطابق ثاني مع مدخل مستقل. بيانات تجريبية.', purpose: 'SALE', price: 42000, currency: 'USD', area: 105, rooms: 3, bedrooms: 2, bathrooms: 1, type: 'APARTMENT', address: 'شارع تجريبي 1', district: 'الغوطة', city: 'حمص', countryCode: 'SY', country: 'سوريا', f: ['balcony'] },
  { title: 'Helle 2-Zimmer-Wohnung in Neukölln', description: 'Altbau mit hohen Decken, Dielenboden und Balkon zum Hof, 5 Minuten zur U-Bahn. Demo-Daten.', purpose: 'RENT', price: 980, serviceCharges: 190, heatingCosts: 85, deposit: 2940, currency: 'EUR', area: 62, rooms: 2, bedrooms: 1, bathrooms: 1, type: 'APARTMENT', address: 'Musterstraße 14', postalCode: '12043', district: 'Neukölln', city: 'Berlin', countryCode: 'DE', country: 'Deutschland', energyCertificateType: 'CONSUMPTION', energyValue: 128, energyCarrier: 'Fernwärme', energyClass: 'D', constructionYear: 1908, f: ['balcony', 'fitted_kitchen'] },
  { title: '3-Zimmer-Wohnung in Kreuzberg', description: 'Ruhige Hofwohnung mit Wohnküche, Aufzug und Kellerabteil. Demo-Daten.', purpose: 'RENT', price: 1450, serviceCharges: 260, heatingCosts: 110, deposit: 4350, currency: 'EUR', area: 84, rooms: 3, bedrooms: 2, bathrooms: 1, type: 'APARTMENT', address: 'Beispielstraße 3', postalCode: '10999', district: 'Kreuzberg', city: 'Berlin', countryCode: 'DE', country: 'Deutschland', energyCertificateType: 'DEMAND', energyValue: 96, energyCarrier: 'Gas', energyClass: 'C', constructionYear: 1925, f: ['elevator', 'storage'] },
  { title: 'Familienwohnung in Pankow zu kaufen', description: 'Vier Zimmer, zwei Bäder, Garten­anteil und Stellplatz in ruhiger Seitenstraße. Demo-Daten.', purpose: 'SALE', price: 489000, commission: '3,57 % inkl. MwSt.', currency: 'EUR', area: 108, rooms: 4, bedrooms: 3, bathrooms: 2, type: 'APARTMENT', address: 'Musterallee 8', postalCode: '13187', district: 'Pankow', city: 'Berlin', countryCode: 'DE', country: 'Deutschland', energyCertificateType: 'DEMAND', energyValue: 72, energyCarrier: 'Wärmepumpe', energyClass: 'B', constructionYear: 2012, f: ['garden', 'parking', 'barrier_free'] },
  { title: 'WG-geeignete Wohnung in Altona', description: 'Drei gleich große Zimmer, gute Anbindung zur S-Bahn. Demo-Daten.', purpose: 'RENT', price: 1290, serviceCharges: 240, heatingCosts: 95, deposit: 3870, currency: 'EUR', area: 79, rooms: 3, bedrooms: 3, bathrooms: 1, type: 'APARTMENT', address: 'Beispielweg 22', postalCode: '22765', district: 'Altona', city: 'Hamburg', countryCode: 'DE', country: 'Deutschland', energyCertificateType: 'CONSUMPTION', energyValue: 141, energyCarrier: 'Gas', energyClass: 'E', constructionYear: 1964, f: ['balcony'] },
  { title: 'Helle 2-Zimmer-Wohnung nahe Universität', description: 'Renovierte Wohnung in ruhiger Lage, 10 Minuten zur Universität, mit Balkon und Einbauküche. Demo-Daten.', purpose: 'RENT', price: 640, serviceCharges: 160, heatingCosts: 70, deposit: 1920, currency: 'EUR', area: 58, rooms: 2, bedrooms: 1, bathrooms: 1, type: 'APARTMENT', address: 'Musterstraße 1', postalCode: '66123', district: 'St. Johann', city: 'Saarbrücken', countryCode: 'DE', country: 'Deutschland', energyCertificateType: 'CONSUMPTION', energyValue: 112.5, energyCarrier: 'Gas', energyClass: 'D', constructionYear: 1972, f: ['balcony', 'fitted_kitchen'] },
  { title: 'Einfamilienhaus mit Garten', description: 'Freistehendes Haus mit großem Garten und Garage in familienfreundlicher Umgebung. Demo-Daten.', purpose: 'SALE', price: 389000, commission: '3,57 % inkl. MwSt.', currency: 'EUR', area: 145, rooms: 5, bedrooms: 4, bathrooms: 2, type: 'HOUSE', address: 'Beispielweg 7', postalCode: '66111', city: 'Saarbrücken', countryCode: 'DE', country: 'Deutschland', energyCertificateType: 'DEMAND', energyValue: 89, energyCarrier: 'Wärmepumpe', energyClass: 'C', constructionYear: 1998, f: ['garden', 'parking'] },
];

async function main() {
  const prisma = connect();
  for (const name of FEATURE_KEYS) await prisma.feature.upsert({ where: { name }, update: {}, create: { name } });

  // Place keys (and multilingual place names in the search index) for listings created before they existed.
  const places = new PlacesService();
  const searchTextFor = (p: { title: string; description: string; city: string; district: string | null; postalCode: string | null; country: string }, keys: ReturnType<PlacesService['resolve']>) =>
    buildSearchText([p.title, p.description, p.city, p.district, p.postalCode, p.country, ...[keys.cityKey, keys.districtKey, keys.regionKey].flatMap((k) => { const pl = places.get(k); return pl ? [pl.names.ar, pl.names.de, pl.names.en] : []; })]);
  const stale = await prisma.property.findMany({
    where: { OR: [{ searchText: '' }, { cityKey: null, countryCode: { in: ['SY', 'DE'] } }] },
    select: { id: true, title: true, description: true, city: true, district: true, postalCode: true, country: true, countryCode: true, cityKey: true, searchText: true },
  });
  let backfilled = 0;
  for (const p of stale) {
    const keys = places.resolve(p.countryCode, p.city, p.district);
    if (!keys.cityKey && p.searchText) continue; // unknown place: nothing to add
    await prisma.property.update({ where: { id: p.id }, data: { ...keys, searchText: searchTextFor(p, keys) } });
    backfilled++;
  }
  console.log(`Amenities ready: ${FEATURE_KEYS.length}; listings updated with place keys/search index: ${backfilled}`);

  if (process.argv.includes('--demo')) {
    const env = process.env.APP_ENV || process.env.NODE_ENV || 'development';
    if (env !== 'development') throw new Error(`Refusing to create demo data in ${env}`);
    const password = process.env.DEMO_PASSWORD || `${randomBytes(6).toString('hex')}A1`;
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    const user = await prisma.user.upsert({
      where: { email: 'demo@makaan24.local' },
      update: { password: hash },
      create: { email: 'demo@makaan24.local', name: 'Demo Anbieter', publicPhone: '+49 170 0000000', password: hash, emailVerifiedAt: new Date(), locale: 'de' },
    });
    const features = await prisma.feature.findMany();
    const pick = (...keys: string[]) => features.filter((f) => keys.includes(f.name)).map((f) => ({ featureId: f.id }));
    const dir = resolve(process.env.UPLOAD_DIR || 'uploads');
    await mkdir(dir, { recursive: true });
    const old = await prisma.propertyImage.findMany({ where: { property: { userId: user.id } }, select: { storageKey: true } });
    await prisma.property.deleteMany({ where: { userId: user.id } });
    for (const o of old) await import('fs/promises').then((fs) => fs.unlink(join(dir, o.storageKey)).catch(() => {}));
    let i = 0;
    for (const { f, ...s } of DEMO) {
      i++;
      const country = s.countryCode === 'DE' ? 'DE' : 'SY';
      const svgs = [facadeSvg(country, i), s.type === 'HOUSE' && country === 'SY' ? courtyardSvg(i) : roomSvg(i), ...(i % 2 ? [roomSvg(i + 5)] : [])];
      const images = [];
      for (const [position, svg] of svgs.entries()) images.push({ ...(await demoImage(dir, svg)), position });
      const keys = places.resolve(s.countryCode as string, s.city, s.district as string | undefined);
      const publishedAt = new Date(Date.now() - i * 3_600_000 * 7);
      await prisma.property.create({
        data: {
          ...s,
          ...keys,
          isDemo: true,
          rentPeriod: s.purpose === 'RENT' ? 'MONTHLY' : null,
          status: 'PUBLISHED',
          publishedAt,
          expiresAt: new Date(publishedAt.getTime() + 60 * 86_400_000),
          searchText: searchTextFor({ title: s.title, description: s.description, city: s.city, district: (s.district as string) ?? null, postalCode: (s.postalCode as string) ?? null, country: s.country }, keys),
          user: { connect: { id: user.id } },
          features: { create: pick(...f) },
          images: { create: images },
        },
      });
    }
    console.log(`Demo account: demo@makaan24.local / ${password}  (synthetic data, development only)`);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
