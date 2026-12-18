'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';

/** Saved listings of the signed-in user, loaded once and shared by every card. */
const Ctx = createContext<{ ids: Set<string>; toggle: (id: string) => Promise<boolean> } | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  // Taps made in this session: they win over a list from the server that was requested before them
  // (a tap on a slow phone before the list arrived must not be undone by it).
  const local = useRef(new Map<string, boolean>());
  const apply = (base: Iterable<string>) => {
    const s = new Set(base);
    for (const [id, on] of local.current) on ? s.add(id) : s.delete(id);
    return s;
  };

  useEffect(() => {
    local.current.clear();
    if (!user) return setIds(new Set());
    let live = true;
    api.favoriteIds().then((r) => live && setIds(apply(r))).catch(() => {});
    return () => {
      live = false;
    };
  }, [user]);

  /** Returns false when the user must log in first. Optimistic, rolled back on error. */
  const toggle = useCallback(
    async (id: string) => {
      if (!user) return false;
      const had = ids.has(id);
      local.current.set(id, !had);
      setIds((prev) => apply(prev));
      try {
        await (had ? api.removeFavorite(id) : api.addFavorite(id));
      } catch {
        local.current.set(id, had);
        setIds((prev) => apply(prev));
      }
      return true;
    },
    [ids, user],
  );

  const value = useMemo(() => ({ ids, toggle }), [ids, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFavorites() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useFavorites outside FavoritesProvider');
  return ctx;
}
