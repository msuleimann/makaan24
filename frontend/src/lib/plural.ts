import type { Plural } from '@/i18n/ux.en';

/** Picks the plural form for n in the given locale (Arabic has six forms) and fills in {n}. */
export function plural(locale: string, n: number, forms: Plural, format: (n: number) => string = String) {
  const cat = new Intl.PluralRules(locale).select(n);
  return (forms[cat] ?? forms.other).replace('{n}', format(n));
}
