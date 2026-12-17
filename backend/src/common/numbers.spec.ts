import { parseLocalNumber } from './numbers';

describe('parseLocalNumber', () => {
  it.each([
    ['80000', 80000],
    ['٨٠٠٠٠', 80000],
    ['٨٠٬٠٠٠', 80000],
    ['۸۰۰۰۰', 80000],
    ['80.000', 80000],
    ['80,000', 80000],
    ['80 000', 80000],
    ['1.500.000.000', 1500000000],
    ['12,5', 12.5],
    ['١٢٫٥', 12.5],
  ])('%s → %d', (input, expected) => expect(parseLocalNumber(input)).toBe(expected));
  it.each(['abc', '1.2.3', '-5', '', '1e9'])('rejects %s', (input) => expect(parseLocalNumber(input)).toBeNaN());
});
