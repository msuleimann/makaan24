import { Injectable } from '@nestjs/common';
import { normalizeSearch } from '../common/search-text';
import { MARKETS } from './markets';
import { Names, PLACES, PlaceDef } from './places.data';

export type Locale = 'ar' | 'de' | 'en';
export interface PlaceKeys { regionKey: string | null; cityKey: string | null; districtKey: string | null }

const BY_KEY = new Map(PLACES.map((p) => [p.key, p]));
/** All spellings of a place, normalised the same way as search text. */
const SPELLINGS = new Map<string, string[]>(
  PLACES.map((p) => [p.key, [...new Set([p.names.ar, p.names.de, p.names.en, ...(p.aliases ?? [])].map(normalizeSearch).filter(Boolean))]]),
);

/** Short location in all three languages: "District, City" (or just the city); null for unknown places. */
export function shortPlaceNames(keys: { cityKey?: string | null; districtKey?: string | null }): Names | null {
  const city = keys.cityKey ? BY_KEY.get(keys.cityKey) : undefined;
  if (!city) return null;
  const district = keys.districtKey ? BY_KEY.get(keys.districtKey) : undefined;
  const sep = { ar: '، ', de: ', ', en: ', ' } as const;
  const out = {} as Names;
  for (const l of ['ar', 'de', 'en'] as const) out[l] = district ? `${district.names[l]}${sep[l]}${city.names[l]}` : city.names[l];
  return out;
}

@Injectable()
export class PlacesService {
  get(key: string | null | undefined): PlaceDef | undefined {
    return key ? BY_KEY.get(key) : undefined;
  }

  /** Maps the free-text city/district of a listing to place keys. Unknown places stay null (listing still works). */
  resolve(countryCode: string | null | undefined, city?: string | null, district?: string | null): PlaceKeys {
    const none: PlaceKeys = { regionKey: null, cityKey: null, districtKey: null };
    if (countryCode !== 'SY' && countryCode !== 'DE') return none;
    const match = (text: string | null | undefined, filter: (p: PlaceDef) => boolean) => {
      const t = normalizeSearch(text ?? '');
      if (!t) return undefined;
      return PLACES.find((p) => filter(p) && SPELLINGS.get(p.key)!.includes(t));
    };
    const cityPlace = match(city, (p) => p.kind === 'city' && p.country === countryCode);
    if (!cityPlace) return none;
    // Districts only inside the matched city, so equal names in other cities never mix.
    const districtPlace = match(district, (p) => p.kind === 'district' && p.parent === cityPlace.key);
    return { regionKey: cityPlace.parent ?? null, cityKey: cityPlace.key, districtKey: districtPlace?.key ?? null };
  }

  name(key: string | null | undefined, locale: Locale): string | undefined {
    return this.get(key)?.names[locale];
  }

  /** Full context line for a place: "المزة، دمشق، سوريا". */
  context(key: string, locale: Locale): string {
    const parts: string[] = [];
    let p = this.get(key);
    // A capital city has the same name as its governorate/state; skip the duplicate.
    while (p) {
      const name = p.names[locale];
      if (parts[parts.length - 1] !== name) parts.push(name);
      p = this.get(p.parent);
    }
    const country = MARKETS.find((m) => m.code === this.get(key)?.country)?.names[locale];
    if (country && parts[parts.length - 1] !== country) parts.push(country);
    return parts.join(locale === 'ar' ? '، ' : ', ');
  }

  /**
   * Suggestions while typing, in any of the three languages or common transliterations.
   * `counts` (published listings per key) ranks places with listings first; places without listings still show.
   */
  suggest(q: string, opts: { country?: string; locale: Locale; counts?: Map<string, number>; limit?: number }) {
    const term = normalizeSearch(q);
    if (!term) return [];
    const kindRank = { city: 0, district: 1, region: 2 } as const;
    const scored: { p: PlaceDef; score: number }[] = [];
    for (const p of PLACES) {
      if (opts.country && p.country !== opts.country) continue;
      // City-states and capitals (Berlin, Hamburg, Damascus …): offer the city only, not a same-named region.
      if (p.kind === 'region' && PLACES.some((c) => c.parent === p.key && c.kind === 'city' && c.names.de === p.names.de)) continue;
      if (!MARKETS.find((m) => m.code === p.country)?.enabled) continue;
      let best = 99;
      for (const s of SPELLINGS.get(p.key)!) {
        if (s === term) best = Math.min(best, 0);
        else if (s.startsWith(term)) best = Math.min(best, 1);
        else if (s.split(' ').some((w) => w.startsWith(term))) best = Math.min(best, 2);
      }
      if (best < 99) scored.push({ p, score: best * 10 + kindRank[p.kind] - Math.min(5, opts.counts?.get(p.key) ?? 0) / 10 });
    }
    scored.sort((a, b) => a.score - b.score || a.p.names[opts.locale].localeCompare(b.p.names[opts.locale]));
    return scored.slice(0, opts.limit ?? 8).map(({ p }) => this.describe(p.key, opts.locale, opts.counts));
  }

  describe(key: string, locale: Locale, counts?: Map<string, number>) {
    const p = this.get(key)!;
    return {
      key: p.key,
      kind: p.kind,
      countryCode: p.country,
      name: p.names[locale],
      context: this.context(p.key, locale),
      listings: counts?.get(p.key) ?? 0,
    };
  }
}
