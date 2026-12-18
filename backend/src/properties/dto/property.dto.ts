import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CountryCode, Currency, EnergyCertificateType, ListingPurpose, PropertyType, RentPeriod } from '../../generated/prisma/client';

import { localNumber } from '../../common/numbers';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const MONEY = { maxDecimalPlaces: 2 };

export const ENERGY_CLASSES = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

export class CreatePropertyDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(5) @MaxLength(120)
  title: string;

  @ApiProperty() @Transform(trim) @IsString() @MinLength(20) @MaxLength(5000)
  description: string;

  @ApiProperty({ enum: ListingPurpose }) @IsEnum(ListingPurpose)
  purpose: ListingPurpose;

  @ApiPropertyOptional({ enum: RentPeriod }) @IsOptional() @IsEnum(RentPeriod)
  rentPeriod?: RentPeriod;

  @ApiProperty({ description: 'SALE: purchase price. RENT: base rent (Kaltmiete).' })
  @Type(() => Number) @IsNumber(MONEY) @Min(0) @Max(1e13)
  price: number;

  @ApiProperty({ enum: Currency }) @IsEnum(Currency)
  currency: Currency;

  @ApiPropertyOptional({ description: 'Service charges (Nebenkosten) per month' })
  @IsOptional() @Type(() => Number) @IsNumber(MONEY) @Min(0) @Max(1e9)
  serviceCharges?: number;

  @ApiPropertyOptional({ description: 'Heating costs per month' })
  @IsOptional() @Type(() => Number) @IsNumber(MONEY) @Min(0) @Max(1e9)
  heatingCosts?: number;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  heatingInServiceCharges?: boolean;

  @ApiPropertyOptional({ description: 'Security deposit (Kaution)' })
  @IsOptional() @Type(() => Number) @IsNumber(MONEY) @Min(0) @Max(1e11)
  deposit?: number;

  @ApiPropertyOptional({ description: "Buyer's commission, e.g. '3,57 % inkl. MwSt.' or 'provisionsfrei'" })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  commission?: string;

  @ApiProperty() @Type(() => Number) @IsNumber(MONEY) @Min(1) @Max(1_000_000)
  area: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(200)
  rooms?: number;

  @ApiProperty() @Type(() => Number) @IsInt() @Min(0) @Max(100)
  bedrooms: number;

  @ApiProperty() @Type(() => Number) @IsInt() @Min(0) @Max(100)
  bathrooms: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1000) @Max(2100)
  constructionYear?: number;

  @ApiProperty({ enum: PropertyType }) @IsEnum(PropertyType)
  type: PropertyType;

  @ApiProperty({ enum: CountryCode }) @IsEnum(CountryCode)
  countryCode: CountryCode;

  @ApiProperty() @Transform(trim) @IsString() @MinLength(2) @MaxLength(80)
  country: string;

  @ApiProperty() @Transform(trim) @IsString() @MinLength(2) @MaxLength(80)
  city: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  district?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @Matches(/^[A-Za-z0-9 -]{3,10}$/, { message: 'postalCode is invalid' })
  postalCode?: string;

  @ApiProperty({ description: 'Street and house number (hidden unless showExactAddress)' })
  @Transform(trim) @IsString() @MinLength(3) @MaxLength(200)
  address: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  showExactAddress?: boolean;

  @ApiPropertyOptional({ description: 'Approximate latitude; rounded server-side' })
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-90) @Max(90)
  lat?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(-180) @Max(180)
  lng?: number;

  @ApiPropertyOptional({ description: 'Show the public phone from the profile on this listing' })
  @IsOptional() @IsBoolean()
  showPhone?: boolean;

  @ApiPropertyOptional({ description: 'Show a WhatsApp button for the public phone (requires showPhone)' }) @IsOptional() @IsBoolean()
  showWhatsapp?: boolean;

  @ApiPropertyOptional({ enum: EnergyCertificateType }) @IsOptional() @IsEnum(EnergyCertificateType)
  energyCertificateType?: EnergyCertificateType;

  @ApiPropertyOptional({ description: 'kWh/(m²·a)' }) @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(2000)
  energyValue?: number;

  @ApiPropertyOptional({ description: 'Non-residential buildings: final energy for electricity, kWh/(m²·a)' }) @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(2000)
  energyValueElectricity?: number;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(60)
  energyCarrier?: string;

  @ApiPropertyOptional({ enum: ENERGY_CLASSES }) @IsOptional() @IsIn(ENERGY_CLASSES)
  energyClass?: string;

  @ApiPropertyOptional({ description: 'Publish on behalf of an agency you belong to' })
  @IsOptional() @IsUUID()
  agencyId?: string;

  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @IsUUID('4', { each: true })
  featureIds?: string[];
}

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {}

export const LISTING_ACTIONS = ['submit', 'pause', 'resume', 'markSold', 'markRented', 'renew', 'archive'] as const;
export type ListingAction = (typeof LISTING_ACTIONS)[number];

export class ListingActionDto {
  @ApiProperty({ enum: LISTING_ACTIONS }) @IsIn(LISTING_ACTIONS)
  action: ListingAction;
}

export const SORT_OPTIONS = ['newest', 'oldest', 'price_asc', 'price_desc', 'area_desc'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export class PropertyQueryDto {
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  page = 1;

  @ApiPropertyOptional({ default: 12, maximum: 50 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  limit = 12;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: ListingPurpose }) @IsOptional() @IsEnum(ListingPurpose)
  purpose?: ListingPurpose;

  @ApiPropertyOptional({ enum: RentPeriod }) @IsOptional() @IsEnum(RentPeriod)
  rentPeriod?: RentPeriod;

  @ApiPropertyOptional({ enum: PropertyType }) @IsOptional() @IsEnum(PropertyType)
  type?: PropertyType;

  @ApiPropertyOptional({ enum: CountryCode }) @IsOptional() @IsEnum(CountryCode)
  countryCode?: CountryCode;

  @ApiPropertyOptional({ enum: Currency, description: 'Required when filtering or sorting by price' })
  @IsOptional() @IsEnum(Currency)
  currency?: Currency;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({ description: 'Place key from GET /places (region, city or district), language-independent' })
  @IsOptional() @Matches(/^[a-z]{2}-[a-z0-9-]{2,60}$/) place?: string;

  @ApiPropertyOptional({ description: 'Postal code or its beginning' })
  @IsOptional() @Transform(trim) @Matches(/^[A-Za-z0-9 -]{1,10}$/) postalCode?: string;

  @ApiPropertyOptional({ description: 'Map area "west,south,east,north" (WGS84). Listings without their own position count at their district or city centre.' })
  @IsOptional() @Matches(/^-?\d{1,3}(\.\d{1,6})?(,-?\d{1,3}(\.\d{1,6})?){3}$/) bbox?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(localNumber) @IsNumber() @Min(0) minPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(localNumber) @IsNumber() @Min(0) maxPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(localNumber) @IsNumber() @Min(0) minArea?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(localNumber) @IsNumber() @Min(0) maxArea?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(localNumber) @IsInt() @Min(0) bedrooms?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(localNumber) @IsNumber() @Min(0) rooms?: number;

  @ApiPropertyOptional({ enum: SORT_OPTIONS, default: 'newest' }) @IsOptional() @IsIn(SORT_OPTIONS)
  sort: SortOption = 'newest';
}

export class ReorderImagesDto {
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(50) @IsUUID('4', { each: true })
  imageIds: string[];
}
