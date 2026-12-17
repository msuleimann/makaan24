'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Data saver for slow or expensive connections: smaller photos, gallery and map only on request.
 * On by default when the browser reports "Save-Data"; the person's own choice is remembered on this device.
 */
const KEY = 'makaan24.dataSaver';
const Ctx = createContext<{ saver: boolean; setSaver: (on: boolean) => void }>({ saver: false, setSaver: () => {} });

export function DataSaverProvider({ children }: { children: ReactNode }) {
  const [saver, setState] = useState(false);
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(KEY);
    } catch {
      /* storage unavailable */
    }
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    setState(stored === null ? !!conn?.saveData : stored === '1');
  }, []);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-saver', saver);
  }, [saver]);
  const setSaver = useCallback((on: boolean) => {
    setState(on);
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, []);
  const value = useMemo(() => ({ saver, setSaver }), [saver, setSaver]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useDataSaver = () => useContext(Ctx);

/** Listing photo in a fixed smaller width (served by the API as ?w=480|960); other URLs are returned unchanged. */
export function sized(url: string, width: 480 | 960) {
  if (!/\/api\/media\/[0-9a-f-]{36}\.webp/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}w=${width}`;
}
