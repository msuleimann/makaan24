import type { CountryCode, Currency } from './types';

/**
 * The property market the user browses (Syria, Germany or all). It is a preference only:
 * never derived from IP, phone number or device language, and explicit link parameters always win.
 * Mirrors backend src/places/markets.ts (checked by the journey test).
 */
export type MarketCode = 'SY' | 'DE';
export type Market = MarketCode | 'ALL';
export const MARKETS: Record<MarketCode, { currencies: Currency[]; postalCode: boolean }> = {
  SY: { currencies: ['USD', 'SYP'], postalCode: false },
  DE: { currencies: ['EUR'], postalCode: true },
};
export const MARKET_CODES = Object.keys(MARKETS) as MarketCode[];
export const isMarket = (c: string | null | undefined): c is MarketCode => !!c && c in MARKETS;
export const currenciesFor = (country: string | null | undefined): Currency[] => (isMarket(country) ? MARKETS[country].currencies : ['USD', 'EUR', 'SYP']);
export const countryOfPlace = (key: string | null | undefined): CountryCode | undefined => {
  const c = key?.slice(0, 2).toUpperCase();
  return isMarket(c) ? c : undefined;
};
