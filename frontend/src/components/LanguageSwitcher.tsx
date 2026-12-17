'use client';

import { LOCALE_LIST, LOCALES, useI18n } from '@/i18n';

export default function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, dict } = useI18n();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{dict.nav.language}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as typeof locale)}
        className={`min-h-[40px] rounded-xl border-slate-300 bg-white py-1.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${compact ? 'pe-8 ps-2' : 'pe-9 ps-3'}`}
      >
        {LOCALE_LIST.map((l) => (
          <option key={l} value={l}>
            {compact ? l.toUpperCase() : LOCALES[l].meta.name}
          </option>
        ))}
      </select>
    </label>
  );
}
