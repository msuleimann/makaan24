'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

const KEY = 'makaan24.market';
const MarketContext = createContext<{ market: Market; setMarket: (m: Market) => void } | null>(null);

export function MarketProvider({ children }: { children: ReactNode }) {
  const [market, setState] = useState<Market>('ALL');
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'ALL' || isMarket(saved)) setState(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const setMarket = useCallback((m: Market) => {
    setState(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      /* ignore */
    }
  }, []);
  const value = useMemo(() => ({ market, setMarket }), [market, setMarket]);
  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket() {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error('useMarket outside MarketProvider');
  return ctx;
}
