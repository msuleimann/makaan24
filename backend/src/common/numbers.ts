/**
 * Parses numbers as people type them in Arabic, German and English:
 * Arabic-Indic (٠١٢) and Persian (۰۱۲) digits, grouping with "٬" "," " " "'" or German dots ("80.000"),
 * and the Arabic decimal separator "٫". Returns NaN for anything else.
 */
export function parseLocalNumber(input: unknown): number {
  if (typeof input === 'number') return input;
  if (typeof input !== 'string') return NaN;
  let s = input
    .trim()
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\u00A0\u202F'\u066C]/g, '')
    .replace(/\u066B/g, '.');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // German grouping: 80.000
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); // English grouping: 80,000.5
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); // German decimal: 12,5
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

/**
 * class-transformer helper for numeric query parameters. Reads the raw value from `obj`, because implicit
 * conversion has already turned "٨٠٬٠٠٠" into NaN by the time `value` arrives.
 */
export const localNumber = ({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
  const raw = obj[key];
  return raw === '' || raw == null ? undefined : parseLocalNumber(raw);
};
