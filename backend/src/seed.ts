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
import { CountryCode, Currency, EnergyCertificateType, ListingPurpose, PropertyType } from './generated/prisma/client';

export const FEATURE_KEYS = [
  'parking', 'elevator', 'balcony', 'garden', 'pool', 'furnished', 'air_conditioning', 'central_heating',
  'solar_power', 'generator', 'security', 'storage', 'sea_view', 'pets_allowed', 'barrier_free', 'fitted_kitchen',
];

async function placeholderImage(dir: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-width="18" stroke-linejoin="round" opacity=".85"><path d="M420 420 600 270l180 150"/><path d="M460 390v190h280V390"/><path d="M560 580v-110h80v110"/></g></svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  const storageKey = `${randomUUID()}.webp`;
  await writeFile(join(dir, storageKey), data);
  return { storageKey, width: info.width, height: info.height, bytes: info.size };
}

async function main() {
  const prisma = connect();
  for (const name of FEATURE_KEYS) await prisma.feature.upsert({ where: { name }, update: {}, create: { name } });

  const stale = await prisma.property.findMany({ where: { searchText: '' }, select: { id: true, title: true, description: true, city: true, district: true, postalCode: true, country: true } });
  for (const p of stale) {
    await prisma.property.update({ where: { id: p.id }, data: { searchText: buildSearchText([p.title, p.description, p.city, p.district, p.postalCode, p.country]) } });
  }
  console.log(`Amenities ready: ${FEATURE_KEYS.length}; search index backfilled: ${stale.length}`);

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
    const samples = [
      { title: 'Helle 2-Zimmer-Wohnung nahe Universität', description: 'Renovierte Wohnung in ruhiger Lage, 10 Minuten zur Universität, mit Balkon und Einbauküche. Synthetisches Demo-Inserat.', purpose: ListingPurpose.RENT, price: 640, serviceCharges: 160, heatingCosts: 70, deposit: 1920, currency: Currency.EUR, area: 58, rooms: 2, bedrooms: 1, bathrooms: 1, type: PropertyType.APARTMENT, address: 'Musterstraße 1', postalCode: '66123', district: 'St. Johann', city: 'Saarbrücken', countryCode: CountryCode.DE, country: 'Deutschland', energyCertificateType: EnergyCertificateType.CONSUMPTION, energyValue: 112.5, energyCarrier: 'Gas', energyClass: 'D', constructionYear: 1972, f: ['balcony', 'fitted_kitchen'], color: '#1d52f0' },
      { title: 'Einfamilienhaus mit Garten', description: 'Freistehendes Haus mit großem Garten und Garage in familienfreundlicher Umgebung. Synthetisches Demo-Inserat.', purpose: ListingPurpose.SALE, price: 389000, commission: '3,57 % inkl. MwSt.', currency: Currency.EUR, area: 145, rooms: 5, bedrooms: 4, bathrooms: 2, type: PropertyType.HOUSE, address: 'Beispielweg 7', postalCode: '66111', city: 'Saarbrücken', countryCode: CountryCode.DE, country: 'Deutschland', energyCertificateType: EnergyCertificateType.DEMAND, energyValue: 89, energyCarrier: 'Wärmepumpe', energyClass: 'C', constructionYear: 1998, f: ['garden', 'parking'], color: '#0f766e' },
      { title: 'شقة حديثة في المزة مع إطلالة', description: 'شقة مشمسة بتشطيب حديث، قريبة من الخدمات والمواصلات، مع مطبخ مجهز. إعلان تجريبي اصطناعي.', purpose: ListingPurpose.SALE, price: 95000, currency: Currency.USD, area: 135, rooms: 4, bedrooms: 3, bathrooms: 2, type: PropertyType.APARTMENT, address: 'شارع تجريبي 3', district: 'المزة', city: 'دمشق', countryCode: CountryCode.SY, country: 'سوريا', f: ['elevator', 'balcony', 'solar_power'], color: '#b45309' },
      { title: 'محل تجاري في حلب الجديدة', description: 'محل على شارع رئيسي بواجهة زجاجية، مناسب لمختلف الأنشطة التجارية. إعلان تجريبي اصطناعي.', purpose: ListingPurpose.RENT, price: 3500000, currency: Currency.SYP, area: 80, bedrooms: 0, bathrooms: 1, type: PropertyType.COMMERCIAL, address: 'الشارع الرئيسي', district: 'حلب الجديدة', city: 'حلب', countryCode: CountryCode.SY, country: 'سوريا', f: ['storage', 'generator'], color: '#7c3aed' },
    ];
    const old = await prisma.propertyImage.findMany({ where: { property: { userId: user.id } }, select: { storageKey: true } });
    await prisma.property.deleteMany({ where: { userId: user.id } });
    for (const o of old) await import('fs/promises').then((fs) => fs.unlink(join(dir, o.storageKey)).catch(() => {}));
    for (const { f, color, ...s } of samples) {
      const image = await placeholderImage(dir, color);
      await prisma.property.create({
        data: {
          ...s,
          rentPeriod: s.purpose === 'RENT' ? 'MONTHLY' : null,
          status: 'PUBLISHED',
          publishedAt: new Date(),
          expiresAt: new Date(Date.now() + 60 * 86_400_000),
          searchText: buildSearchText([s.title, s.description, s.city, s.district, s.postalCode, s.country]),
          userId: user.id,
          features: { create: pick(...f) },
          images: { create: [image] },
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
