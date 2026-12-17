/**
 * Screenshots for visual review: pages × viewports (360/390/768/1440) × locales, light + dark.
 *   BASE=http://localhost:3000 OUT=shots node e2e/capture.mjs
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const API = process.env.API || BASE.replace(':3000', ':3001');
const OUT = process.env.OUT || 'e2e/screenshots/capture';
mkdirSync(OUT, { recursive: true });

const first = await (await fetch(`${API}/api/properties?limit=1`)).json();
const id = first.data?.[0]?.id;
const pages = [
  ['home', '/'],
  ['search', '/search/'],
  ...(id ? [['detail', `/l/${id}/`]] : []),
];
const widths = (process.env.WIDTHS || '360,390,768,1440').split(',').map(Number);
const locales = (process.env.LOCALES || 'ar,de').split(',');
const themes = (process.env.THEMES || 'light,dark').split(',');

const browser = await chromium.launch();
for (const theme of themes) {
  for (const locale of locales) {
    for (const w of widths) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 800 ? 800 : 900 }, deviceScaleFactor: 1, colorScheme: theme });
      await ctx.addInitScript(([l, t]) => { localStorage.setItem('makaan24.locale', l); localStorage.setItem('makaan24.theme', t); }, [locale, theme]);
      const p = await ctx.newPage();
      for (const [name, path] of pages) {
        if (theme === 'dark' && w !== 390 && w !== 1440) continue;
        await p.goto(BASE + path, { waitUntil: 'networkidle' });
        await p.waitForTimeout(400);
        await p.screenshot({ path: `${OUT}/${name}-${locale}-${w}-${theme}.png`, fullPage: true });
      }
      await ctx.close();
    }
  }
}
await browser.close();
console.log('saved to', OUT);
