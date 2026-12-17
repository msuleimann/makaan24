export type PropertyType = 'APARTMENT' | 'HOUSE' | 'VILLA' | 'OFFICE' | 'LAND' | 'COMMERCIAL' | 'OTHER';
export type PropertyStatus = 'AVAILABLE' | 'SOLD' | 'RENTED' | 'PENDING';
export type Purpose = 'SALE' | 'RENT';
export type Currency = 'USD' | 'EUR' | 'SYP';
export type SortOption = 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'area_desc';

export const PROPERTY_TYPES: PropertyType[] = ['APARTMENT', 'HOUSE', 'VILLA', 'OFFICE', 'LAND', 'COMMERCIAL', 'OTHER'];
export const PURPOSES: Purpose[] = ['SALE', 'RENT'];
export const CURRENCIES: Currency[] = ['USD', 'EUR', 'SYP'];
export const SORT_OPTIONS: SortOption[] = ['newest', 'price_asc', 'price_desc', 'area_desc', 'oldest'];
export const MAX_IMAGES = 15;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: 'USER' | 'AGENT' | 'ADMIN';
  createdAt?: string;
}

export interface PropertyImage {
  id: string;
  url: string;
  position: number;
}

export interface Property {
  id: string;
  title: string;
  description: string;
  purpose: Purpose;
  price: number;
  currency: Currency;
  area: number;
  bedrooms: number;
  bathrooms: number;
  type: PropertyType;
  status: PropertyStatus;
  address: string;
  city: string;
  country: string;
  userId: string;
  user?: Pick<User, 'id' | 'name' | 'phone' | 'email'>;
  images: PropertyImage[];
  features: { feature: { id: string; name: string } }[];
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface PropertyInput {
  title: string;
  description: string;
  purpose: Purpose;
  price: number;
  currency: Currency;
  area: number;
  bedrooms: number;
  bathrooms: number;
  type: PropertyType;
  address: string;
  city: string;
  country: string;
  featureIds: string[];
  status?: PropertyStatus;
}

export interface SearchParams {
  q?: string;
  purpose?: Purpose;
  type?: PropertyType;
  city?: string;
  currency?: Currency;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  sort?: SortOption;
  page?: number;
  limit?: number;
}
