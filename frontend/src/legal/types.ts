export interface LegalSection {
  h: string;
  p: string[];
}
export interface LegalDoc {
  title: string;
  draft: string;
  sections: LegalSection[];
}
export type LegalKey = 'privacy' | 'terms' | 'policy' | 'accessibility' | 'dsa';
export type LegalTexts = Record<LegalKey, LegalDoc>;
