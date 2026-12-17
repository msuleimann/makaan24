'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, onSession, refreshSession } from './api';
import type { User } from './types';

interface AuthValue {
  user: User | null;
  ready: boolean;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const off = onSession(setUser);
    // Restore the session from the HttpOnly cookie (web) or secure storage (app).
    refreshSession().finally(() => setReady(true));
    return () => {
      off();
    };
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    // Drop cached pages/photos so the next person on this device sees nothing of this session.
    try {
      navigator.serviceWorker?.controller?.postMessage({ type: 'clear' });
      localStorage.removeItem('makaan24.listingDraft');
    } catch {
      /* storage unavailable */
    }
  }, []);

  const value = useMemo(() => ({ user, ready, setUser, logout }), [user, ready, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export const isStaff = (u: User | null) => !!u && (u.role === 'ADMIN' || u.role === 'MODERATOR');
