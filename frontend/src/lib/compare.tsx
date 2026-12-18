'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/** Listings picked for comparison, kept on this device only (no account needed). */
export const COMPARE_MAX = 3;
const KEY = 'makaan24.compare';
type Value = { ids: string[]; toggle: (id: string) => 'added' | 'removed' | 'full'; remove: (id: string) => void; clear: () => void };
const Ctx = createContext<Value | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(v)) setIds(v.filter((x) => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)).slice(0, COMPARE_MAX));
    } catch {
      /* ignore */
    }
  }, []);
  const persist = (next: string[]) => {
    setIds(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const toggle = useCallback(
    (id: string) => {
      if (ids.includes(id)) {
        persist(ids.filter((x) => x !== id));
        return 'removed' as const;
      }
      if (ids.length >= COMPARE_MAX) return 'full' as const;
      persist([...ids, id]);
      return 'added' as const;
    },
    [ids],
  );
  const remove = useCallback((id: string) => persist(ids.filter((x) => x !== id)), [ids]);
  const clear = useCallback(() => persist([]), []);
  const value = useMemo(() => ({ ids, toggle, remove, clear }), [ids, toggle, remove, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCompare() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCompare outside CompareProvider');
  return ctx;
}
