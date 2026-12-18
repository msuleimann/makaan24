import type { Names } from './places.data';

/**
 * Listing markets. A market is offered in the interface only when `enabled` is true, its places
 * exist in places.data.ts and its tests pass. Users can live anywhere; this only describes where
 * the PROPERTY is.
 */
export interface MarketDef {
  code: 'SY' | 'DE';
  enabled: boolean;
  names: Names;
  /** Currencies allowed for listings in this market; the first is the suggested default. */
  currencies: ('EUR' | 'USD' | 'SYP')[];
  regionLabel: Names;
  postalCode: { required: boolean; pattern?: string };
  /** Market-specific mandatory fields (e.g. energy certificate in Germany). */
  legal: { energyCertificate: boolean; rentServiceCharges: boolean; commission: boolean };
}

export const MARKETS: readonly MarketDef[] = [
  {
    code: 'SY',
    enabled: true,
    names: { ar: 'سوريا', de: 'Syrien', en: 'Syria' },
    currencies: ['USD', 'SYP'],
    regionLabel: { ar: 'المحافظة', de: 'Gouvernement', en: 'Governorate' },
    postalCode: { required: false },
    legal: { energyCertificate: false, rentServiceCharges: false, commission: false },
  },
  {
    code: 'DE',
    enabled: true,
    names: { ar: 'ألمانيا', de: 'Deutschland', en: 'Germany' },
    currencies: ['EUR'],
    regionLabel: { ar: 'الولاية', de: 'Bundesland', en: 'State' },
    postalCode: { required: true, pattern: '^[0-9]{5}$' },
    legal: { energyCertificate: true, rentServiceCharges: true, commission: true },
  },
];

export const marketOf = (code: string | null | undefined) => MARKETS.find((m) => m.code === code && m.enabled);
