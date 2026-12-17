import type { Currency } from './types';

export function formatPrice(value: number, currency: Currency, locale: string) {
  if (currency === 'SYP') {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)} ${locale.startsWith('ar') ? 'ل.س' : 'SYP'}`;
  }
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}

export function formatNumber(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
}

export function formatDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}

/** Digits only, international format for tel: and wa.me links. */
export function phoneDigits(phone: string) {
  let digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
  return digits;
}
