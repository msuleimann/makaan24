import { countryOfPlace, currenciesFor, isMarket, MARKETS } from './markets';
import { normalizeNumberInput, parseLocalNumber } from './numbers';
import type { Currency, SearchParams } from './types';

/**
 * Search filters as they appear in the URL. Only language-independent values (keys, codes, numbers),
 * so a link shared from an Arabic interface opens the same search on a German device.
 */
export const FILTER_KEYS = ['purpose', 'country', 'place', 'q', 'type', 'currency', 'minPrice', 'maxPrice', 'rooms', 'minArea', 'maxArea', 'postalCode', 'bbox', 'sort', 'page'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Partial<Record<FilterKey, string>>;
export type RemovedField = 'place' | 'currency' | 'postalCode' | 'price' | 'bbox';

const numericKeys = new Set<FilterKey>(['minPrice', 'maxPrice', 'rooms', 'minArea', 'maxArea', 'page']);
function queryValue(key: FilterKey, value: string) {
  return numericKeys.has(key) ? normalizeNumberInput(value) : value;
}

export function fromParams(params: URLSearchParams): Filters {
  const f: Filters = {};
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (v) f[k] = queryValue(k, v);
  }
  // A place implies its country, also in links that omit it.
  if (f.place && !f.country) f.country = countryOfPlace(f.place);
  return f;
}

export function toQueryString(f: Filters): string {
  const q = new URLSearchParams();
  for (const k of FILTER_KEYS) if (f[k]) q.set(k, queryValue(k, f[k]!));
  return q.toString();
}

export function hasPrice(f: Filters) {
  return !!(f.minPrice || f.maxPrice || f.sort === 'price_asc' || f.sort === 'price_desc');
}

/** The only currency a market allows is applied automatically (Germany → EUR); otherwise the user chooses. */
export function impliedCurrency(country: string | undefined): Currency | undefined {
  return isMarket(country) && MARKETS[country].currencies.length === 1 ? MARKETS[country].currencies[0] : undefined;
}

/** Validation messages keyed by field; empty when the filters can be sent. */
export function validate(f: Filters): Partial<Record<'minPrice' | 'maxPrice' | 'minArea' | 'maxArea' | 'rooms' | 'currency' | 'range', 'invalid' | 'currency' | 'range'>> {
  const errors: ReturnType<typeof validate> = {};
  for (const k of ['minPrice', 'maxPrice', 'minArea', 'maxArea', 'rooms'] as const) {
    if (f[k] && Number.isNaN(parseLocalNumber(f[k]!))) errors[k] = 'invalid';
  }
  if (hasPrice(f) && !(f.currency || impliedCurrency(f.country))) errors.currency = 'currency';
  const min = f.minPrice ? parseLocalNumber(f.minPrice) : NaN;
  const max = f.maxPrice ? parseLocalNumber(f.maxPrice) : NaN;
  if (!Number.isNaN(min) && !Number.isNaN(max) && min > max) errors.range = 'range';
  return errors;
}

/**
 * Applies a country change: removes only what does not fit the new country and reports it,
 * so the interface can explain the change instead of silently dropping filters.
 */
export function changeCountry(f: Filters, country: string | undefined): { next: Filters; removed: RemovedField[] } {
  const next: Filters = { ...f, country, page: undefined };
  const removed: RemovedField[] = [];
  if (next.place && countryOfPlace(next.place) !== country) {
    delete next.place;
    removed.push('place');
  }
  if (next.currency && country && !currenciesFor(country).includes(next.currency as Currency)) {
    delete next.currency;
    removed.push('currency');
    // Amounts were meant in the old currency; keeping them would silently change their meaning.
    if (next.minPrice || next.maxPrice) {
      delete next.minPrice;
      delete next.maxPrice;
      removed.push('price');
    }
  }
  // A map area belongs to the old country's map.
  if (next.bbox && country !== f.country) {
    delete next.bbox;
    removed.push('bbox');
  }
  if (next.postalCode && !(isMarket(country) && MARKETS[country].postalCode)) {
    delete next.postalCode;
    removed.push('postalCode');
  }
  return { next, removed };
}

/** Filters → API query. Numbers in any digit system are normalised here. */
export function toApi(f: Filters, limit = 12): SearchParams {
  const num = (v?: string) => {
    if (!v) return undefined;
    const n = parseLocalNumber(v);
    return Number.isNaN(n) ? undefined : n;
  };
  const priced = hasPrice(f);
  return {
    q: f.q || undefined,
    place: f.place || undefined,
    purpose: (f.purpose as SearchParams['purpose']) || undefined,
    type: (f.type as SearchParams['type']) || undefined,
    countryCode: isMarket(f.country) ? f.country : undefined,
    postalCode: f.postalCode || undefined,
    bbox: isBox(f.bbox) ? f.bbox : undefined,
    // A currency filter is only sent with a price: browsing without budget shows every currency.
    currency: priced ? ((f.currency as Currency) || impliedCurrency(f.country)) : (f.currency as Currency) || undefined,
    minPrice: num(f.minPrice),
    maxPrice: num(f.maxPrice),
    rooms: num(f.rooms),
    minArea: num(f.minArea),
    maxArea: num(f.maxArea),
    sort: (f.sort as SearchParams['sort']) || 'newest',
    page: num(f.page) || 1,
    limit,
  };
}

/** URL query for a saved search (stored with API parameter names, e.g. countryCode → country). */
export function savedSearchQuery(params: Record<string, unknown>): string {
  const f: Filters = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    const key = (k === 'countryCode' ? 'country' : k) as FilterKey;
    if ((FILTER_KEYS as readonly string[]).includes(key)) f[key] = String(v);
  }
  return toQueryString(f);
}

/** "west,south,east,north" with sane bounds (URLs are user input). */
export function isBox(v: string | undefined): v is string {
  if (!v) return false;
  const n = v.split(',').map(Number);
  return n.length === 4 && n.every((x) => Number.isFinite(x)) && n[0] < n[2] && n[1] < n[3] && n[1] >= -90 && n[3] <= 90 && n[0] >= -180 && n[2] <= 180;
}

/** Map area for the URL: 4 decimals (~10 m) keep links short and stable. */
export function boxParam(west: number, south: number, east: number, north: number) {
  const r = (x: number) => String(Math.round(x * 1e4) / 1e4);
  return [west, south, east, north].map(r).join(',');
}
