/**
 * Parses numbers typed in Arabic, German or English (mirror of backend src/common/numbers.ts):
 * ٠-٩ and ۰-۹ digits, grouping with ٬ , . space or ', Arabic decimal ٫, German decimal comma. NaN if not a number.
 */
export function parseLocalNumber(input: string): number {
  let s = input
    .trim()
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\u00A0\u202F'\u066C]/g, '')
    .replace(/\u066B/g, '.');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

/** Normalised string for a URL parameter ('' when empty, the raw text when invalid so the form can flag it). */
export function normalizeNumberInput(input: string): string {
  if (!input.trim()) return '';
  const n = parseLocalNumber(input);
  return Number.isNaN(n) ? input : String(n);
}

/** Converts Arabic-Indic and Persian digits to 0-9 (for phone numbers typed on an Arabic keyboard). */
export function toLatinDigits(input: string): string {
  return input.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}
