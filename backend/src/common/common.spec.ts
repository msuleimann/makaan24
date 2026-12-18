import { decrypt, encrypt, hmac, randomToken, safeEqual, sha256 } from './crypto';
import { buildSearchText, expandTerm, normalizeSearch } from './search-text';
import { totalRent } from '../properties/properties.presenter';

describe('search normalisation', () => {
  it('folds Arabic letter variants and diacritics', () => {
    expect(normalizeSearch('اللاذقيّة')).toBe(normalizeSearch('اللاذقيه'));
    expect(normalizeSearch('إدلب')).toBe('ادلب');
    expect(normalizeSearch('مستشفى')).toBe('مستشفي');
  });

  it('folds German umlauts and ß', () => {
    expect(normalizeSearch('Saarbrücken Straße')).toBe('saarbruecken strasse');
    expect(normalizeSearch('MÜNCHEN')).toBe('muenchen');
  });

  it('expands city synonyms across languages', () => {
    expect(expandTerm(normalizeSearch('Damascus'))).toContain(normalizeSearch('دمشق'));
    expect(buildSearchText(['Wohnung in München'])).toContain('munich');
  });

  it('strips punctuation that could be used for pattern tricks', () => {
    expect(normalizeSearch("%_'; DROP TABLE--")).toBe('drop table');
  });
});

describe('crypto helpers', () => {
  it('encrypts with authenticated encryption and detects tampering', () => {
    const c = encrypt('key', 'JBSWY3DPEHPK3PXP');
    expect(c).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decrypt('key', c)).toBe('JBSWY3DPEHPK3PXP');
    const parts = c.split('.');
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith('A') ? 'BB' : 'AA');
    expect(() => decrypt('key', parts.join('.'))).toThrow();
    expect(() => decrypt('other-key', c)).toThrow();
  });

  it('creates high-entropy tokens and constant-time comparisons', () => {
    expect(randomToken()).toHaveLength(43);
    expect(randomToken()).not.toBe(randomToken());
    expect(sha256('a')).toHaveLength(64);
    expect(safeEqual(hmac('k', 'v'), hmac('k', 'v'))).toBe(true);
    expect(safeEqual(hmac('k', 'v'), hmac('k', 'w'))).toBe(false);
  });
});

describe('rent breakdown', () => {
  const base = { purpose: 'RENT' as const, price: 700, serviceCharges: 150, heatingCosts: 60, heatingInServiceCharges: false };
  it('adds base rent, service charges and heating', () => expect(totalRent(base)).toBe(910));
  it('does not count heating twice when included', () => expect(totalRent({ ...base, heatingInServiceCharges: true })).toBe(850));
  it('is unknown without service charges and for sales', () => {
    expect(totalRent({ ...base, serviceCharges: null })).toBeNull();
    expect(totalRent({ ...base, purpose: 'SALE' })).toBeNull();
  });
  it('handles decimals without floating point noise', () => expect(totalRent({ ...base, price: 700.1, serviceCharges: 0.2, heatingCosts: 0 })).toBe(700.3));
});
