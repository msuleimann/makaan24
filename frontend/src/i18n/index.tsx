'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import ar from './ar';
import de from './de';
import en, { Dictionary } from './en';

export const LOCALES = { ar, de, en } as const;
export type Locale = keyof typeof LOCALES;
export const LOCALE_LIST: Locale[] = ['ar', 'de', 'en'];
const STORAGE_KEY = 'makaan24.locale';

const fallback = (process.env.NEXT_PUBLIC_DEFAULT_LOCALE as Locale) || 'ar';

function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved && saved in LOCALES) return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : '').slice(0, 2) as Locale;
  return nav in LOCALES ? nav : fallback;
}

type Vars = Record<string, string | number>;

interface I18nValue {
  locale: Locale;
  dict: Dictionary;
  dir: 'rtl' | 'ltr';
  setLocale: (l: Locale) => void;
  /** Replaces {placeholders} in a translated string. */
  fmt: (text: string, vars?: Vars) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(fallback);

  useEffect(() => setLocaleState(detectLocale()), []);

  useEffect(() => {
    const d = LOCALES[locale];
    document.documentElement.lang = locale;
    document.documentElement.dir = d.meta.dir;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const fmt = useCallback(
    (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : text),
    [],
  );

  const value = useMemo<I18nValue>(() => {
    const dict = LOCALES[locale];
    return { locale, dict, dir: dict.meta.dir as 'rtl' | 'ltr', setLocale, fmt };
  }, [locale, setLocale, fmt]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
