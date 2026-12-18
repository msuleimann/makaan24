export type PropertyType = 'APARTMENT' | 'HOUSE' | 'VILLA' | 'OFFICE' | 'LAND' | 'COMMERCIAL' | 'OTHER';
export type PropertyStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'PAUSED' | 'SOLD' | 'RENTED' | 'EXPIRED' | 'ARCHIVED';
export type Purpose = 'SALE' | 'RENT';
export type RentPeriod = 'MONTHLY' | 'SHORT_TERM';
export type Currency = 'USD' | 'EUR' | 'SYP';
export type CountryCode = 'DE' | 'SY' | 'OTHER';
export type EnergyCertificateType = 'NONE_AVAILABLE' | 'NOT_REQUIRED' | 'DEMAND' | 'CONSUMPTION';
export type SortOption = 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'area_desc';
export type ListingAction = 'submit' | 'pause' | 'resume' | 'markSold' | 'markRented' | 'renew' | 'archive';

export const PROPERTY_TYPES: PropertyType[] = ['APARTMENT', 'HOUSE', 'VILLA', 'OFFICE', 'LAND', 'COMMERCIAL', 'OTHER'];
export const RESIDENTIAL_TYPES: PropertyType[] = ['APARTMENT', 'HOUSE', 'VILLA'];
export const NON_RESIDENTIAL_TYPES: PropertyType[] = ['OFFICE', 'COMMERCIAL'];
export const PURPOSES: Purpose[] = ['SALE', 'RENT'];
export const CURRENCIES: Currency[] = ['EUR', 'USD', 'SYP'];
export const COUNTRIES: CountryCode[] = ['DE', 'SY', 'OTHER'];
export const ENERGY_TYPES: EnergyCertificateType[] = ['CONSUMPTION', 'DEMAND', 'NONE_AVAILABLE', 'NOT_REQUIRED'];
export const ENERGY_CLASSES = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const SORT_OPTIONS: SortOption[] = ['newest', 'price_asc', 'price_desc', 'area_desc', 'oldest'];
export const MAX_IMAGES = 15;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const REPORT_CATEGORIES = ['fraud', 'discrimination', 'illegal_content', 'wrong_information', 'duplicate', 'copyright', 'privacy', 'spam', 'harassment', 'other'] as const;

export interface User {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  name: string;
  phone: string | null;
  publicPhone: string | null;
  role: 'USER' | 'AGENT' | 'MODERATOR' | 'ADMIN';
  status: string;
  mfaEnabled: boolean;
  locale: string;
  createdAt?: string;
}

export interface PropertyImage {
  id: string;
  url: string;
  width?: number;
  height?: number;
}

export interface Advertiser {
  id: string;
  type: 'PRIVATE' | 'COMMERCIAL';
  name: string;
  phone: string | null;
  /** Advertiser agreed to WhatsApp contact for the shown phone. */
  whatsapp?: boolean;
  agency: null | {
    id: string;
    name: string;
    legalName: string;
    address: string;
    email: string;
    phone: string | null;
    registerInfo: string | null;
    vatId: string | null;
    licenseInfo: string | null;
    verified: boolean;
    verifiedAt?: string | null;
  };
}

export type Names = { ar: string; de: string; en: string };
export interface PlaceSuggestion {
  key: string;
  kind: 'region' | 'city' | 'district';
  countryCode: 'SY' | 'DE';
  name: string;
  context: string;
  listings: number;
}

export interface Property {
  id: string;
  place?: { regionKey: string | null; cityKey: string | null; districtKey: string | null };
  /** District and city in all three languages when the place is known. */
  placeNames?: Names | null;
  pricePerSqm?: number | null;
  isDemo?: boolean;
  title: string;
  description: string;
  purpose: Purpose;
  rentPeriod: RentPeriod | null;
  price: number;
  currency: Currency;
  serviceCharges: number | null;
  heatingCosts: number | null;
  heatingInServiceCharges: boolean;
  totalRent: number | null;
  deposit: number | null;
  commission: string | null;
  area: number;
  rooms: number | null;
  bedrooms: number;
  bathrooms: number;
  constructionYear: number | null;
  type: PropertyType;
  status: PropertyStatus;
  countryCode: CountryCode;
  country: string;
  city: string;
  district: string | null;
  postalCode: string | null;
  address: string | null;
  latApprox: number | null;
  lngApprox: number | null;
  /** Map position: rounded own position, or the district/city centre (never the address). */
  map?: MapPosition | null;
  /** Moderation queue only: facts for the reviewer (no verdict). */
  review?: { duplicates: { id: string; title: string; status: PropertyStatus }[]; accountCreatedAt: string | null; ownerRejected: number };
  /** Recorded price changes after publication (detail only). */
  priceHistory?: PriceChange[];
  energy: null | { certificateType: EnergyCertificateType; value: number | null; valueElectricity?: number | null; carrier: string | null; class: string | null };
  features: { id: string; name: string }[];
  images: PropertyImage[];
  featured: boolean;
  publishedAt: string | null;
  updatedAt: string;
  advertiser: Advertiser;
  canManage?: boolean;
  canEdit?: boolean;
  // owner / staff only
  showExactAddress?: boolean;
  showPhone?: boolean;
  showWhatsapp?: boolean;
  statusReason?: string | null;
  agencyId?: string | null;
  userId?: string;
  expiresAt?: string | null;
  createdAt?: string;
  stats?: { views30d: number; favorites: number };
  reviewFlags?: string[];
}

export interface MapPosition {
  lat: number;
  lng: number;
  precision: 'approx' | 'district' | 'city';
}

export interface MapPoint extends MapPosition {
  id: string;
  title: string;
  price: number;
  currency: Currency;
  purpose: Purpose;
  rentPeriod: RentPeriod | null;
}

export interface PriceChange {
  oldPrice: number;
  newPrice: number;
  oldCurrency: Currency;
  newCurrency: Currency;
  changedAt: string;
}

export interface AdvertiserStats {
  listings: Partial<Record<PropertyStatus, number>>;
  views30d: number;
  viewsDaily: { day: string; views: number }[];
  favorites: number;
  conversations30d: number;
  since: string;
}

export interface Paginated<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface PropertyInput {
  title: string;
  description: string;
  purpose: Purpose;
  rentPeriod?: RentPeriod;
  price: number;
  currency: Currency;
  serviceCharges?: number;
  heatingCosts?: number;
  heatingInServiceCharges?: boolean;
  deposit?: number;
  commission?: string;
  area: number;
  rooms?: number;
  bedrooms: number;
  bathrooms: number;
  constructionYear?: number;
  type: PropertyType;
  countryCode: CountryCode;
  country: string;
  city: string;
  district?: string;
  postalCode?: string;
  address: string;
  showExactAddress?: boolean;
  showPhone?: boolean;
  showWhatsapp?: boolean;
  energyCertificateType?: EnergyCertificateType;
  energyValue?: number;
  energyValueElectricity?: number;
  energyCarrier?: string;
  energyClass?: string;
  agencyId?: string;
  featureIds: string[];
}

export interface SearchParams {
  q?: string;
  place?: string;
  /** Map area "west,south,east,north". */
  bbox?: string;
  minArea?: number;
  maxArea?: number;
  purpose?: Purpose;
  type?: PropertyType;
  city?: string;
  countryCode?: CountryCode;
  postalCode?: string;
  currency?: Currency;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  rooms?: number;
  sort?: SortOption;
  page?: number;
  limit?: number;
}

export interface ConversationSummary {
  id: string;
  property: { id: string; title: string; status: string };
  buyer: { id: string; name: string } | null;
  seller: { id: string; name: string } | null;
  messages: { body: string; senderId: string | null; createdAt: string; readAt: string | null }[];
  lastMessageAt: string;
}

export interface Conversation extends ConversationSummary {
  blockedByMe: boolean;
  otherDeleted?: boolean;
  messages: { id: string; body: string; senderId: string | null; createdAt: string; readAt: string | null }[] & ConversationSummary['messages'];
}

export interface PublicConfig {
  environment: string;
  publicLaunch: boolean;
  operatorComplete: boolean;
  operator: { name?: string; representative?: string; address?: string; email?: string; phone?: string; register?: string; vatId?: string };
  features: { payments: boolean; messages: boolean; savedSearchAlerts: boolean };
  reportCategories: string[];
}
