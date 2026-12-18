/**
 * User journeys from the design brief, in Chromium against a running stack with demo data (seed --demo).
 *   BASE=http://localhost:3000 node e2e/journeys.mjs
 * Read-only: uses published demo listings, creates no accounts.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const API = process.env.API || BASE.replace(':3000', ':3001');
const SHOTS = process.env.SHOTS || 'e2e/screenshots/journeys';
const AXE = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const step = async (name, fn) => {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`✔ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`✘ ${name}: ${String(e.message || e).split('\n')[0]}`);
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const prefs = (ctx, { locale, market }) => ctx.addInitScript(([l, m]) => {
  localStorage.setItem('makaan24.locale', l);
  if (m) localStorage.setItem('makaan24.market', m); else localStorage.removeItem('makaan24.market');
}, [locale, market]);
const cardIds = (page) => page.$$eval('article h3 a', (as) => as.map((a) => a.getAttribute('href')).sort());
const apiIds = async (q) => ((await (await fetch(`${API}/api/properties?${q}&limit=50`)).json()).data.map((d) => d.id));
const axe = async (page, label) => {
  await page.addScriptTag({ path: AXE });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id}(${x.nodes.length}) ${x.nodes[0]?.target?.join(' ')}`));
  assert(!v.length, `${label}: ${v.join('; ')}`);
};

const browser = await chromium.launch();
let sharedUrl = '';

// ── 1. Berlin, Arabic interface: flat for sale in Mezzeh, Damascus, up to 80,000 USD ─────────────
await step('Berlin → Mezzeh: search by keyboard, Arabic digits, share link', async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await prefs(ctx, { locale: 'ar' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/');
  await page.getByRole('button', { name: 'شراء' }).click();
  const place = page.getByRole('combobox', { name: /المدينة/ });
  await place.click();
  await place.type('المز', { delay: 40 });
  await page.getByRole('option', { name: /المزة/ }).first().waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'بحث', exact: true }).click();
  await page.waitForURL(/place=sy-damascus-mezzeh/);
  await page.getByRole('button', { name: /الفلاتر/ }).click();
  const sheet = page.getByRole('dialog', { name: 'الفلاتر' });
  await sheet.getByRole('combobox', { name: 'العملة' }).selectOption('USD');
  await sheet.getByLabel('الميزانية: إلى').fill('٨٠٬٠٠٠');
  await sheet.getByRole('button', { name: /عرض|نتيجة|نتائج/ }).click();
  await page.waitForURL(/maxPrice=/);
  const url = new URL(page.url());
  assert(url.searchParams.get('place') === 'sy-damascus-mezzeh', 'place key missing');
  assert(url.searchParams.get('purpose') === 'SALE', 'purpose missing');
  assert(url.searchParams.get('currency') === 'USD', 'currency missing');
  assert(url.searchParams.get('maxPrice') === '80000', 'Arabic budget was not normalized for sharing');
  assert(url.searchParams.get('country') === 'SY', 'country missing');
  await page.waitForSelector('article h3 a');
  const shown = await cardIds(page);
  const expected = await apiIds('place=sy-damascus-mezzeh&purpose=SALE&currency=USD&maxPrice=80000');
  assert(shown.length === expected.length && expected.every((id) => shown.some((h) => h.includes(id))), `results differ: ${shown} vs ${expected}`);
  const prices = await page.$$eval('article p.num.text-xl', (ps) => ps.map((p) => p.textContent));
  assert(prices.every((p) => /US\$|\$/.test(p)), 'non-USD price shown');
  sharedUrl = page.url();
  await page.screenshot({ path: `${SHOTS}/1-berlin-mezzeh-ar.png`, fullPage: true });
  await ctx.close();
});

// ── 2. The sister in Syria opens the link on a German device with market preference "Germany" ─────
await step('shared link opens the same search on a German device (explicit link beats saved market)', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE' });
  await prefs(ctx, { locale: 'de', market: 'DE' });
  const page = await ctx.newPage();
  await page.goto(sharedUrl);
  await page.waitForSelector('article h3 a');
  assert(new URL(page.url()).searchParams.get('country') === 'SY', 'saved market overrode the link');
  const ids = await cardIds(page);
  const expected = await apiIds('place=sy-damascus-mezzeh&purpose=SALE&currency=USD&maxPrice=80000');
  if (ids.length !== expected.length) {
    // Diagnostics for an intermittent mismatch seen once (2026-12-18): what was shown vs. what the API returns.
    await page.screenshot({ path: `${SHOTS}/FAILED-shared-link.png`, fullPage: true });
    console.log('   shown:', ids.join(' '), '\n   api:', expected.join(' '), '\n   url:', page.url());
  }
  assert(ids.length === expected.length, `German device shows ${ids.length}, expected ${expected.length}`);
  await page.getByRole('heading', { level: 1, name: 'Mezzeh' }).waitFor();
  await page.screenshot({ path: `${SHOTS}/2-shared-link-de.png`, fullPage: true });
  await ctx.close();
});

// ── 3. Changing the language keeps the search and the results ─────────────────────────────────────
await step('switching language keeps filters and results', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await prefs(ctx, { locale: 'ar' });
  const page = await ctx.newPage();
  await page.goto(sharedUrl);
  await page.waitForSelector('article h3 a');
  const before = await cardIds(page);
  const urlBefore = page.url();
  await page.locator('header select').nth(1).selectOption('en');
  await page.getByRole('heading', { level: 1, name: 'Mezzeh' }).waitFor();
  assert(page.url() === urlBefore, 'URL changed with language');
  assert(JSON.stringify(await cardIds(page)) === JSON.stringify(before), 'results changed with language');
  await page.locator('header select').nth(1).selectOption('de');
  await page.getByRole('heading', { level: 1, name: 'Mezzeh' }).waitFor();
  await ctx.close();
});

// ── 4. Reverse journey: someone in Syria looks for a rental flat in Berlin, in euro ────────────────
await step('Syria → Berlin: rental in euro, currency fixed by the market', async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await prefs(ctx, { locale: 'ar', market: 'SY' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/search/');
  await page.waitForURL(/country=SY/); // saved market applies when the link has no country
  await page.getByRole('button', { name: /الفلاتر/ }).click();
  const sheet = page.getByRole('dialog', { name: 'الفلاتر' });
  await sheet.getByRole('button', { name: 'إيجار' }).click();
  const place = sheet.getByRole('combobox', { name: /المدينة/ });
  await place.fill('');
  await place.type('برلي', { delay: 40 });
  await sheet.getByRole('option', { name: /برلين/ }).first().click();
  assert((await sheet.getByRole('combobox', { name: 'البلد' }).inputValue()) === 'DE', 'country did not follow the place');
  await sheet.getByText('الإعلانات في ألمانيا باليورو').waitFor();
  await sheet.getByLabel('الميزانية: إلى').fill('1000');
  await sheet.getByRole('button', { name: /عرض|نتيجة|نتائج/ }).click();
  await page.waitForURL(/place=de-berlin/);
  const u = new URL(page.url());
  assert(u.searchParams.get('country') === 'DE' && u.searchParams.get('purpose') === 'RENT', 'wrong filters');
  await page.waitForSelector('article h3 a');
  const ids = await cardIds(page);
  const expected = await apiIds('place=de-berlin&purpose=RENT&currency=EUR&maxPrice=1000');
  assert(ids.length === expected.length && ids.length > 0, `expected ${expected.length} got ${ids.length}`);
  await page.screenshot({ path: `${SHOTS}/4-syria-berlin-ar.png`, fullPage: true });
  await ctx.close();
});

// ── 5. Back from a listing returns to the same scroll position ─────────────────────────────────────
await step('back from details restores the result list and scroll position', async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await prefs(ctx, { locale: 'de' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/search/');
  await page.waitForSelector('article h3 a');
  const links = page.locator('article h3 a');
  const target = links.nth(Math.min(5, (await links.count()) - 1));
  await target.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(300);
  const y = await page.evaluate(() => window.scrollY);
  assert(y > 600, `not scrolled far enough (${y})`);
  await target.click();
  await page.waitForURL(/\/l\//);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.goBack();
  await page.waitForSelector('article h3 a');
  await page.waitForTimeout(500);
  const y2 = await page.evaluate(() => window.scrollY);
  assert(Math.abs(y2 - y) < 80, `scroll ${y2} vs ${y}`);
  await ctx.close();
});

// ── 6. Details: contact bar does not cover content or navigation; price, costs, no exact address ──
await step('detail page on a phone: sticky contact bar above the bottom navigation', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await prefs(ctx, { locale: 'de' });
  const page = await ctx.newPage();
  const rent = (await (await fetch(`${API}/api/properties?place=de-berlin-neukoelln&limit=1`)).json()).data[0];
  await page.goto(`${BASE}/l/${rent.id}/`);
  await page.getByRole('heading', { level: 1 }).waitFor();
  const bar = await page.locator('a[href="#contact"]').boundingBox();
  const nav = await page.locator('nav[aria-label="App"]').boundingBox();
  assert(bar && nav && bar.y + bar.height <= nav.y + 1, 'contact bar overlaps the navigation');
  await page.getByText('Warmmiete').first().waitFor();
  await page.getByText('Nebenkosten').first().waitFor();
  assert(!(await page.content()).includes('Musterstraße 14'), 'exact address shown without consent');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const lastLink = await page.getByRole('link', { name: 'Impressum' }).boundingBox();
  const bar2 = await page.locator('a[href="#contact"]').boundingBox();
  assert(lastLink && bar2 && lastLink.y + lastLink.height <= bar2.y, 'footer hidden behind the contact bar');
  await page.screenshot({ path: `${SHOTS}/6-detail-de-iphone.png`, fullPage: false });
  await ctx.close();
});

// ── 7. Accessibility, viewports and dark mode ──────────────────────────────────────────────────────
for (const [w, theme, locale] of [[360, 'light', 'ar'], [390, 'dark', 'ar'], [768, 'light', 'de'], [1440, 'dark', 'en'], [1440, 'light', 'ar']]) {
  await step(`axe + no horizontal scroll at ${w}px, ${theme}, ${locale}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await ctx.addInitScript(([l, t]) => { localStorage.setItem('makaan24.locale', l); localStorage.setItem('makaan24.theme', t); }, [locale, theme]);
    const page = await ctx.newPage();
    for (const path of ['/', '/search/?country=SY&purpose=SALE', sharedUrl.replace(BASE, '')]) {
      await page.goto(BASE + path);
      await page.waitForLoadState('networkidle');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(over <= 1, `${path}: horizontal overflow ${over}px`);
      await axe(page, `${path} ${w} ${theme}`);
    }
    await ctx.close();
  });
}

// ── 8. Empty results and a missing photo are handled ───────────────────────────────────────────────
await step('empty results show guidance; filter chips remove filters', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await prefs(ctx, { locale: 'de' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/search/?country=DE&place=de-hamburg&purpose=SALE&currency=EUR&maxPrice=1000`);
  await page.getByText('Keine passenden Anzeigen').waitFor();
  await page.getByRole('button', { name: /Filter entfernen: 0–1.000/ }).click();
  await page.waitForURL((u) => !u.searchParams.has('maxPrice'));
  await ctx.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
