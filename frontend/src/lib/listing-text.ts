import type { Locale } from '@/i18n';
import type { Property } from './types';

/** Location in the interface language when the place is known, otherwise as the advertiser wrote it. */
export function shortLocation(p: Pick<Property, 'placeNames' | 'district' | 'city' | 'postalCode'>, locale: Locale) {
  if (p.placeNames) return p.placeNames[locale];
  return [p.district, p.postalCode ? `${p.postalCode} ${p.city}` : p.city].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
}
