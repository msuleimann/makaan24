import { COMMON_PASSWORDS } from './common-passwords';

/** Words every attacker tries first for this site. */
const SITE_WORDS = ['makaan24', 'makaan', 'mkaan', 'immobilie', 'wohnung', 'password', 'passwort', 'kennwort'];

/**
 * Rejects passwords that are on a common-password list or are only a common word / site word /
 * the user's own name or email with digits and symbols around it (OWASP ASVS 6.2.11/6.2.12, offline).
 */
export function isWeakPassword(password: string, context: { email?: string | null; name?: string | null } = {}): boolean {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return true;
  if (/^(.)\1+$/.test(lower)) return true;
  // Strip leading/trailing digits and symbols: "Password2026!" → "password", "123qwertz456" → "qwertz".
  const core = lower.replace(/^[^a-zäöüß]+/, '').replace(/[^a-zäöüß]+$/, '');
  if (core.length >= 3 && core.length <= lower.length && /^[a-zäöüß]+$/.test(core) && COMMON_PASSWORDS.has(core)) return true;
  const personal = [
    ...(context.email ? [context.email.split('@')[0]] : []),
    ...(context.name ? context.name.split(/\s+/) : []),
  ]
    .map((t) => t.toLowerCase().replace(/[^a-z0-9äöüß]/g, ''))
    .filter((t) => t.length >= 4);
  return [...SITE_WORDS, ...personal].some((w) => core === w || core.includes(w) && core.length - w.length < 3);
}
