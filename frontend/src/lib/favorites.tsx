'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';

/** Saved listings of the signed-in user, loaded once and shared by every card. */
const Ctx = createContext<{ ids: Set<string>; toggle: (id: string) => Promise<boolean> } | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return setIds(new Set());
    api.favoriteIds().then((r) => setIds(new Set(r))).catch(() => {});
  }, [user]);

  /** Returns false when the user must log in first. Optimistic, rolled back on error. */
  const toggle = useCallback(
    async (id: string) => {
      if (!user) return false;
      const had = ids.has(id);
      const next = new Set(ids);
      if (had) next.delete(id);
      else next.add(id);
      setIds(next);
      try {
        await (had ? api.removeFavorite(id) : api.addFavorite(id));
      } catch {
        setIds(ids);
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
