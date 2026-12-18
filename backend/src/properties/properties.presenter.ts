import { Prisma } from '../generated/prisma/client';
import { mapPosition } from '../places/places.centres';
import { shortPlaceNames } from '../places/places.service';
import { StorageService } from '../storage/storage.service';

/** Data loaded for every listing response. Never selects advertiser email or private phone. */
export const LISTING_INCLUDE = {
  user: { select: { id: true, name: true, publicPhone: true, role: true } },
  agency: {
    select: { id: true, name: true, legalName: true, address: true, email: true, phone: true, registerInfo: true, vatId: true, licenseInfo: true, verificationStatus: true, verifiedAt: true },
  },
  images: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
  features: { select: { feature: { select: { id: true, name: true } } } },
} satisfies Prisma.PropertyInclude;

export type ListingRow = Prisma.PropertyGetPayload<{ include: typeof LISTING_INCLUDE }>;

/** Monthly total rent = base rent + service charges + heating (unless heating is included in service charges). */
export function totalRent(p: Pick<ListingRow, 'purpose' | 'price' | 'serviceCharges' | 'heatingCosts' | 'heatingInServiceCharges'>) {
  if (p.purpose !== 'RENT' || p.serviceCharges == null) return null;
  return Math.round((p.price + p.serviceCharges + (p.heatingInServiceCharges ? 0 : p.heatingCosts ?? 0)) * 100) / 100;
}

/** Display name for private advertisers: first name + initial (privacy by default). */
function displayName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1].charAt(0)}.` : parts[0];
}

/** Public representation: minimal personal data, exact address and phone only when the advertiser opted in. */
export function presentPublic(p: ListingRow, storage: StorageService) {
  const commercial = !!p.agency;
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    purpose: p.purpose,
    rentPeriod: p.rentPeriod,
    price: p.price,
    currency: p.currency,
    serviceCharges: p.serviceCharges,
    heatingCosts: p.heatingCosts,
    heatingInServiceCharges: p.heatingInServiceCharges,
    totalRent: totalRent(p),
    /** Sale price per m² in the listing's own currency (only for sales with a known area). */
    pricePerSqm: p.purpose === 'SALE' && p.area > 0 ? Math.round(p.price / p.area) : null,
    deposit: p.deposit,
    commission: p.commission,
    area: p.area,
    rooms: p.rooms,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    constructionYear: p.constructionYear,
    type: p.type,
    status: p.status,
    countryCode: p.countryCode,
    country: p.country,
    city: p.city,
    district: p.district,
    postalCode: p.postalCode,
    place: { regionKey: p.regionKey, cityKey: p.cityKey, districtKey: p.districtKey },
    /** District and city in ar/de/en when the place is known, so the location follows the interface language. */
    placeNames: shortPlaceNames(p),
    address: p.showExactAddress ? p.address : null,
    latApprox: p.latApprox,
    lngApprox: p.lngApprox,
    /** Map position: rounded position, else district or city centre (precision says which). */
    map: mapPosition(p),
    energy: p.energyCertificateType
      ? { certificateType: p.energyCertificateType, value: p.energyValue, valueElectricity: p.energyValueElectricity, carrier: p.energyCarrier, class: p.energyClass }
      : null,
    features: p.features.map((f) => f.feature),
    images: p.images.map((i) => ({ id: i.id, url: storage.publicImageUrl(i.storageKey), width: i.width, height: i.height })),
    featured: !!p.featuredUntil && p.featuredUntil > new Date(),
    isDemo: p.isDemo,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    advertiser: {
      id: p.user.id,
      type: commercial ? ('COMMERCIAL' as const) : ('PRIVATE' as const),
      name: commercial ? p.agency!.name : displayName(p.user.name),
      phone: p.showPhone ? p.user.publicPhone : null,
      // WhatsApp only with the advertiser's explicit consent, and only for a shown phone number.
      whatsapp: p.showPhone && p.showWhatsapp && !!p.user.publicPhone,
      // Commercial advertisers must identify themselves (provider information).
      agency: commercial
        ? {
            id: p.agency!.id,
            name: p.agency!.name,
            legalName: p.agency!.legalName,
            address: p.agency!.address,
            email: p.agency!.email,
            phone: p.agency!.phone,
            registerInfo: p.agency!.registerInfo,
            vatId: p.agency!.vatId,
            licenseInfo: p.agency!.licenseInfo,
            verified: p.agency!.verificationStatus === 'VERIFIED',
            /** When staff checked the company details (the badge says what was checked and when). */
            verifiedAt: p.agency!.verificationStatus === 'VERIFIED' ? p.agency!.verifiedAt : null,
          }
        : null,
    },
  };
}

/** Owner / staff representation: everything the advertiser entered, images as signed URLs. */
export function presentPrivate(p: ListingRow, storage: StorageService, extra: { views30d?: number; favorites?: number; staff?: boolean } = {}) {
  return {
    ...presentPublic(p, storage),
    address: p.address,
    showExactAddress: p.showExactAddress,
    showPhone: p.showPhone,
    showWhatsapp: p.showWhatsapp,
    statusReason: p.statusReason,
    agencyId: p.agencyId,
    userId: p.userId,
    expiresAt: p.expiresAt,
    createdAt: p.createdAt,
    images: p.images.map((i) => ({ id: i.id, url: storage.signedImageUrl(i.storageKey), width: i.width, height: i.height, bytes: i.bytes })),
    stats: { views30d: extra.views30d ?? 0, favorites: extra.favorites ?? 0 },
    ...(extra.staff ? { reviewFlags: p.reviewFlags } : {}),
  };
}
