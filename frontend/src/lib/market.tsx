'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export * from './markets';
import { isMarket, type Market } from './markets';

const KEY = 'makaan24.market';
/** Also kept in a cookie so the web server can apply the preference to /search/ before sending the page. */
const COOKIE = 'm24_market';
function rememberCookie(m: Market) {
  try {
    document.cookie = `${COOKIE}=${m}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch {
    /* ignore */
  }
}
/** `ready`: the saved preference has been read (before that, `market` is the default 'ALL'). */
const MarketContext = createContext<{ market: Market; ready: boolean; setMarket: (m: Market) => void } | null>(null);

/** The market saved on this device, or 'ALL'. Safe to call outside React (browser only). */
export function savedMarket(): Market {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ALL' || isMarket(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return 'ALL';
}

export function MarketProvider({ children }: { children: ReactNode }) {
  const [market, setState] = useState<Market>('ALL');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saved = savedMarket();
    setState(saved);
    rememberCookie(saved);
    setReady(true);
  }, []);
  const setMarket = useCallback((m: Market) => {
    setState(m);
    rememberCookie(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      /* ignore */
    }
  }, []);
  const value = useMemo(() => ({ market, ready, setMarket }), [market, ready, setMarket]);
  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket() {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error('useMarket outside MarketProvider');
  return ctx;
}
