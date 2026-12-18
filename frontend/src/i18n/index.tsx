'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import ar from './ar';
import de from './de';
import en, { BaseDictionary } from './en';
import extraAr from './extra.ar';
import extraDe from './extra.de';
import extraEn, { ExtraDictionary } from './extra.en';
import uxAr from './ux.ar';
import uxDe from './ux.de';
import uxEn, { UxDictionary } from './ux.en';

export type Dictionary = BaseDictionary & ExtraDictionary & { ux: UxDictionary };
export const LOCALES: Record<'ar' | 'de' | 'en', Dictionary> = {
  ar: { ...ar, ...extraAr, ux: uxAr },
  de: { ...de, ...extraDe, ux: uxDe },
  en: { ...en, ...extraEn, ux: uxEn },
};
export type Locale = keyof typeof LOCALES;
export const LOCALE_LIST: Locale[] = ['ar', 'de', 'en'];
const STORAGE_KEY = 'makaan24.locale';

const fallback = (process.env.NEXT_PUBLIC_DEFAULT_LOCALE as Locale) || 'de';

function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved && saved in LOCALES) return saved;
  } catch {
    /* storage unavailable */
  }
  // The language cookie (also read by the web server) comes before the browser language.
  const cookie = typeof document !== 'undefined' ? /(?:^|; )m24_locale=(ar|de|en)/.exec(document.cookie)?.[1] : undefined;
  if (cookie) return cookie as Locale;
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

/** Cookie read by the web server so the first HTML is already in the right language (no layout shift). */
export const LOCALE_COOKIE = 'm24_locale';

function rememberLocale(l: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, l);
  } catch {
    /* ignore */
  }
  document.cookie = `${LOCALE_COOKIE}=${l}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale ?? fallback);

  useEffect(() => {
    const detected = detectLocale();
    if (detected !== locale) setLocaleState(detected);
    rememberLocale(detected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const d = LOCALES[locale];
    document.documentElement.lang = locale;
    document.documentElement.dir = d.meta.dir;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    rememberLocale(l);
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
