/**
 * Touch targets: lists interactive elements smaller than 44×44 px (design brief) on key pages at 390 px.
 * Inline text links inside running text are exempt (WCAG 2.5.8 exception); everything else must pass.
 *   BASE=http://localhost:3000 node e2e/targets.mjs
 */
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const b = await chromium.launch();
const api = BASE.replace(':3000', ':3001') + '/api';
const first = (await (await fetch(`${api}/properties?countryCode=SY&limit=1`)).json()).data[0];
const pages = ['/', '/search/?country=SY', `/property/?id=${first.id}`, '/compare/', '/login/', '/register/', '/listings/new/'];
let bad = 0;
for (const locale of ['ar', 'de']) {
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.addCookies([{ name: 'm24_locale', value: locale, url: BASE }]);
  const page = await ctx.newPage();
  for (const path of pages) {
    await page.goto(BASE + path);
    await page.waitForLoadState('networkidle').catch(() => {});
    const small = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('a[href], button, select, input:not([type=hidden]), [role=button], [tabindex="0"]')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        if (el.closest('.sr-only, .leaflet-container')) continue;
        // Links inside a sentence/paragraph are exempt (inline text).
        if (el.tagName === 'A' && el.closest('p, li p, dd, label span') && !el.className.includes('btn')) continue;
        // Stretched links: the whole card is the target.
        if (String(el.className).includes('after:absolute')) continue;
        // Checkboxes/radios count with their label.
        let box = r;
        if (el.tagName === 'INPUT' && ['checkbox', 'radio'].includes(el.type)) {
          const label = el.closest('label');
          if (label) box = label.getBoundingClientRect();
        }
        if (box.height < 44 || box.width < 44) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || el.name || '').trim().slice(0, 30)}" ${Math.round(box.width)}×${Math.round(box.height)}`);
      }
      return [...new Set(out)];
    });
    if (small.length) { bad += small.length; console.log(`${locale} ${path}\n  ${small.join('\n  ')}`); }
  }
  await ctx.close();
}
await b.close();
console.log(bad ? `\n${bad} targets below 44 px` : 'all targets ≥ 44 px');
process.exit(bad ? 1 : 0);
