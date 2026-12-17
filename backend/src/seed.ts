/**
 * Seeds reference data (amenities). Safe to run repeatedly in production.
 *   node dist/seed.js          -> amenities only
 *   node dist/seed.js --demo   -> also a demo account with sample listings (development only)
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { Currency, ListingPurpose, PrismaClient, PropertyType } from './generated/prisma/client';

export const FEATURE_KEYS = [
  'parking', 'elevator', 'balcony', 'garden', 'pool', 'furnished', 'air_conditioning',
  'central_heating', 'solar_power', 'generator', 'security', 'storage', 'sea_view', 'pets_allowed',
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  for (const name of FEATURE_KEYS) {
    await prisma.feature.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log(`Amenities ready: ${FEATURE_KEYS.length}`);

  if (process.argv.includes('--demo')) {
    if (process.env.NODE_ENV === 'production') throw new Error('Refusing to create demo data in production');
    const password = process.env.DEMO_PASSWORD || randomBytes(6).toString('hex') + 'A1';
    const user = await prisma.user.upsert({
      where: { email: 'demo@makaan24.local' },
      update: { password: await bcrypt.hash(password, 12) },
      create: {
        email: 'demo@makaan24.local',
        name: 'Makaan24 Demo',
        phone: '+963944000000',
        password: await bcrypt.hash(password, 12),
      },
    });
    const features = await prisma.feature.findMany();
    const pick = (...keys: string[]) => features.filter((f) => keys.includes(f.name)).map((f) => ({ featureId: f.id }));
    const samples = [
      { title: 'شقة حديثة في المزة مع إطلالة', description: 'شقة مشمسة بتشطيب حديث، قريبة من الخدمات والمواصلات، مع مطبخ مجهز وتدفئة مركزية.', purpose: ListingPurpose.SALE, price: 95000, currency: Currency.USD, area: 135, bedrooms: 3, bathrooms: 2, type: PropertyType.APARTMENT, address: 'المزة، شارع الفيلات الغربية', city: 'دمشق', country: 'سوريا', f: ['elevator', 'balcony', 'central_heating'] },
      { title: 'Helle 2-Zimmer-Wohnung in Saarbrücken', description: 'Renovierte Wohnung in ruhiger Lage, nahe Universität und Innenstadt, mit Balkon und Einbauküche.', purpose: ListingPurpose.RENT, price: 690, currency: Currency.EUR, area: 58, bedrooms: 1, bathrooms: 1, type: PropertyType.APARTMENT, address: 'Dudweiler Landstraße 40', city: 'Saarbrücken', country: 'Deutschland', f: ['balcony', 'storage'] },
      { title: 'فيلا مع حديقة ومسبح في اللاذقية', description: 'فيلا واسعة قرب البحر مع حديقة ومسبح خاص وموقف لسيارتين، مناسبة للعائلات.', purpose: ListingPurpose.SALE, price: 240000, currency: Currency.USD, area: 320, bedrooms: 5, bathrooms: 4, type: PropertyType.VILLA, address: 'مشروع الأزهري', city: 'اللاذقية', country: 'سوريا', f: ['garden', 'pool', 'parking', 'sea_view'] },
      { title: 'محل تجاري في حلب الجديدة', description: 'محل على شارع رئيسي بواجهة زجاجية، مناسب لمختلف الأنشطة التجارية، مع مستودع.', purpose: ListingPurpose.RENT, price: 3500000, currency: Currency.SYP, area: 80, bedrooms: 0, bathrooms: 1, type: PropertyType.COMMERCIAL, address: 'حلب الجديدة، الشارع الرئيسي', city: 'حلب', country: 'سوريا', f: ['storage', 'generator'] },
    ];
    await prisma.property.deleteMany({ where: { userId: user.id } });
    for (const { f, ...s } of samples) {
      await prisma.property.create({ data: { ...s, userId: user.id, features: { create: pick(...f) } } });
    }
    console.log(`Demo account: demo@makaan24.local / ${password}`);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
