import ar from './ar';
import de from './de';
import en from './en';
import type { LegalTexts } from './types';

export const LEGAL: Record<'ar' | 'de' | 'en', LegalTexts> = { ar, de, en };
export type { LegalKey } from './types';
