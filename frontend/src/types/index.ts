export interface User {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'AGENT' | 'ADMIN';
  phone?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export enum PropertyType {
  APARTMENT = 'APARTMENT',
  HOUSE = 'HOUSE',
  VILLA = 'VILLA',
  OFFICE = 'OFFICE',
  LAND = 'LAND',
  COMMERCIAL = 'COMMERCIAL',
  OTHER = 'OTHER',
}

export enum PropertyStatus {
  AVAILABLE = 'AVAILABLE',
  SOLD = 'SOLD',
  RENTED = 'RENTED',
  PENDING = 'PENDING',
}

export interface PropertyImage {
  id: string;
  url: string;
  propertyId: string;
}

export interface Feature {
  id: string;
  name: string;
  description?: string;
}

export interface PropertyFeature {
  propertyId: string;
  featureId: string;
  feature: Feature;
}

export interface Property {
  id: string;
  title: string;
  description: string;
  price: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  type: PropertyType;
  status: PropertyStatus;
  address: string;
  city: string;
  country: string;
  userId: string;
  user?: User;
  images: PropertyImage[];
  features: PropertyFeature[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

