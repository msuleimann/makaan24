/**
 * Normalises text for search so that common spelling variants match:
 * Arabic hamza/alef forms, taa marbuta, alef maqsura and diacritics; German umlauts and ß.
 */
const ARABIC_DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;

export function normalizeSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKC')
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** A few well-known city names in Arabic, German and English map to one canonical token. */
const CITY_SYNONYMS: string[][] = [
  ['دمشق', 'damaskus', 'damascus', 'sham', 'الشام'],
  ['حلب', 'aleppo', 'halab'],
  ['حمص', 'homs'],
  ['حماه', 'hama'],
  ['اللاذقيه', 'latakia', 'latakiya', 'lattakia'],
  ['طرطوس', 'tartus', 'tartous'],
  ['muenchen', 'munich', 'ميونخ'],
  ['koeln', 'cologne', 'كولونيا', 'كولن'],
  ['berlin', 'برلين'],
  ['hamburg', 'هامبورغ'],
  ['saarbruecken', 'زاربروكن', 'ساربروكن'],
  ['frankfurt', 'فرانكفورت'],
];

const SYNONYM_INDEX = new Map<string, string[]>();
for (const group of CITY_SYNONYMS) {
  const normalized = group.map(normalizeSearch);
  for (const term of normalized) SYNONYM_INDEX.set(term, normalized);
}

/** Expands a normalised query term to all known synonyms. */
export function expandTerm(term: string): string[] {
  return SYNONYM_INDEX.get(term) ?? [term];
}

export function buildSearchText(parts: (string | null | undefined)[]) {
  const base = normalizeSearch(parts.filter(Boolean).join(' '));
  const extra = new Set<string>();
  for (const word of base.split(' ')) for (const s of expandTerm(word)) if (s !== word) extra.add(s);
  return [base, ...extra].join(' ');
}
