/**
 * Discovery (design batch 3): map search with the list as text alternative, comparison, price history,
 * advertiser numbers, data-saver mode and the "stop alerts" page.
 *   BASE=http://localhost:3000 MAILBOX=/path/mails.jsonl DATABASE_URL=… node e2e/batch3.mjs
 * Creates synthetic accounts (@e2e.local) in the DEVELOPMENT database and removes them at the end.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const API = process.env.API || BASE.replace(':3000', ':3001') + '/api';
const MAILBOX = process.env.MAILBOX;
const DB = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS || 'e2e/screenshots/batch3';
if (/makaan24\.(de|com)/.test(BASE) || !DB || !/127\.0\.0\.1|localhost/.test(DB)) throw new Error('Only for a local development stack');
mkdirSync(SHOTS, { recursive: true });
const PASSWORD = 'Lange-Probe-Kette-73';
const stamp = Date.now().toString(36);
const results = [];
let current = null; // page of the running step, for a screenshot when it fails
const step = async (name, fn) => {
  try { await fn(); results.push(true); console.log(`✔ ${name}`); } catch (e) {
    results.push(false);
    console.log(`✘ ${name}: ${String(e.message || e).split('\n')[0]}`);
    await current?.screenshot({ path: `${SHOTS}/FAILED-${results.length}.png`, fullPage: true }).catch(() => {});
  }
};
const assert = (c, m) => { if (!c) throw new Error(m); };
const json = async (path, init = {}) => {
  const r = await fetch(API + path, { ...init, headers: { 'content-type': 'application/json', 'x-client': 'app', ...(init.headers || {}) } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} ${r.status} ${JSON.stringify(body)}`);
  return body;
};
const mailToken = async (to) => {
  for (let i = 0; i < 40; i++) {
    let raw = ''; try { raw = readFileSync(MAILBOX, 'utf8'); } catch { /* */ }
    const m = raw.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).reverse().find((x) => x.to?.includes(to));
    const t = m?.text.match(/token=([\w-]+)/)?.[1];
    if (t) return t;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no mail for ' + to);
};
const sql = (q) => execFileSync('psql', [DB, '-qtAc', q]).toString().trim();
async function account(label) {
  const email = `${label}-${stamp}@e2e.local`;
  await json('/auth/register', { method: 'POST', body: JSON.stringify({ name: `${label} Test`, email, password: PASSWORD, acceptTerms: true, locale: 'de' }) });
  await json('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token: await mailToken(email) }) });
  // Make the account older than 24 h so its first listing is not held back as "new account".
  sql(`update "User" set "createdAt" = now() - interval '3 days' where email = '${email}'`);
  const login = await json('/auth/login', { method: 'POST', body: JSON.stringify({ email, password: PASSWORD }) });
  return { email, token: login.accessToken };
}
async function uiLogin(page, email, code) {
  await page.goto(BASE + '/login/');
  await page.fill('#email', email);
  await page.fill('#password', PASSWORD);
  await page.click('form button[type=submit]');
  if (code) {
    const field = page.locator('input[autocomplete="one-time-code"]');
    await field.waitFor();
    await field.fill(code());
    await page.locator('form button[type=submit]').click();
  }
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}


const browser = await chromium.launch();
const owner = await account('owner3');

/** A real photo for the API upload: a screenshot of the home page (≥ the minimum image size). */
async function photo() {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/');
  const png = await p.screenshot();
  await ctx.close();
  return png;
}

let listingId = '';
await step('setup: owner publishes a Berlin rental through the API and lowers the price once', async () => {
  const auth = { authorization: `Bearer ${owner.token}` };
  const created = await json('/properties', { method: 'POST', headers: auth, body: JSON.stringify({
    title: `Altbauwohnung Neukölln Test ${stamp}`, description: `Ruhige Zweizimmerwohnung im Hinterhaus, Testinserat ${stamp} der Browser-Tests.`,
    purpose: 'RENT', price: 1100, currency: 'EUR', serviceCharges: 180, heatingCosts: 70, deposit: 3300, area: 58, rooms: 2, bedrooms: 1, bathrooms: 1,
    type: 'APARTMENT', countryCode: 'DE', country: 'Deutschland', city: 'Berlin', district: 'Neukölln', postalCode: '12047', address: 'Testweg 3',
    energyCertificateType: 'CONSUMPTION', energyValue: 110, energyCarrier: 'Gas', energyClass: 'D', constructionYear: 1910 }) });
  listingId = created.id;
  const form = new FormData();
  form.append('images', new Blob([await photo()], { type: 'image/png' }), 'a.png');
  const up = await fetch(`${API}/properties/${listingId}/images`, { method: 'POST', headers: { ...auth, 'x-client': 'app' }, body: form });
  assert(up.ok, `upload ${up.status}`);
  const pub = await json(`/properties/${listingId}/status`, { method: 'POST', headers: auth, body: JSON.stringify({ action: 'submit' }) });
  assert(pub.status === 'PUBLISHED', `status ${pub.status}`);
  await json(`/properties/${listingId}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ price: 1050 }) });
});

await step('map search: markers for the results, drag, "search this area" adds a removable filter, list stays', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: 'm24_locale', value: 'de', url: BASE }]);
  const page = await ctx.newPage();
  current = page;
  await page.goto(`${BASE}/search/?country=DE&view=map`);
  const pins = page.locator('.m24-pin');
  await pins.first().waitFor();
  const before = await page.locator('article').count();
  assert(before > 0, 'list empty with map open');
  // Keyboard: markers are focusable, Enter opens the popup with links.
  await pins.first().focus();
  await page.keyboard.press('Enter');
  await page.locator('.m24-popup a').first().waitFor();
  await page.keyboard.press('Escape');
  // Zoom in on Berlin by keyboard-independent means: drag the map a bit, then search here.
  const map = page.getByRole('region', { name: /Karte der Ergebnisse/ });
  const box = await map.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 10, { steps: 5 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'In diesem Bereich suchen' }).click();
  await page.waitForURL(/bbox=/);
  await page.getByRole('button', { name: /Filter entfernen: Kartenausschnitt/ }).waitFor();
  await page.screenshot({ path: `${SHOTS}/map-area-de-1440.png` });
  // The list (text alternative) still shows the results of the area.
  await page.locator('article').first().waitFor();
  await page.getByRole('button', { name: /Filter entfernen: Kartenausschnitt/ }).click();
  await page.waitForURL((u) => !u.search.includes('bbox='));
  // Shared links never carry the map view or position.
  assert(!(await page.evaluate(() => location.search)).includes('bbox'), 'bbox kept');
  await ctx.close();
});

await step('map area filter is applied by the API exactly like the list (Berlin box)', async () => {
  const box = '13.08,52.33,13.77,52.68';
  const list = await json(`/properties?bbox=${box}&limit=50`);
  const map = await json(`/properties/map?bbox=${box}`);
  const ids = list.data.map((d) => d.id).sort();
  assert(ids.includes(listingId), 'own Neukölln listing missing');
  assert(JSON.stringify(ids) === JSON.stringify(map.points.map((p) => p.id).sort()), 'list and map differ');
  assert(list.data.every((d) => d.map && d.map.lat > 52.3 && d.map.lat < 52.7), 'outside the box');
});

await step('detail: price history from the recorded change; compare two listings in different currencies', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await ctx.addCookies([{ name: 'm24_locale', value: 'ar', url: BASE }]);
  const page = await ctx.newPage();
  current = page;
  await page.goto(`${BASE}/property/?id=${listingId}`);
  const history = page.getByRole('region', { name: 'تاريخ السعر' });
  await page.getByRole('heading', { name: 'تاريخ السعر' }).waitFor();
  const text = await page.locator('#history').locator('..').innerText();
  assert(/1[.,]100/.test(text) && /1[.,]050/.test(text), `history: ${text}`);
  void history;
  await page.getByRole('button', { name: /أضف .* إلى المقارنة/ }).click();
  // A Syrian listing in USD.
  await page.goto(`${BASE}/search/?country=SY&place=sy-damascus-mezzeh&purpose=SALE`);
  await page.locator('article').first().getByRole('button', { name: /إلى المقارنة/ }).click();
  await page.getByRole('region', { name: 'مقارنة الإعلانات' }).getByRole('link', { name: 'قارن' }).click();
  await page.waitForURL(/\/compare\//);
  await page.getByText('تبقى الأسعار بالعملة التي اختارها كل معلن').waitFor();
  const cells = await page.locator('tbody tr').first().locator('td').allInnerTexts();
  assert(cells.length === 2 && cells.some((c) => c.includes('€')) && cells.some((c) => c.includes('US')), `prices ${cells}`);
  await page.screenshot({ path: `${SHOTS}/compare-ar-390.png`, fullPage: true });
  await page.getByRole('button', { name: /أزل .* من المقارنة/ }).first().click();
  await page.waitForFunction(() => document.querySelector('tbody tr')?.querySelectorAll('td').length === 1, null, { timeout: 5000 });
  await ctx.close();
});

await step('data saver: small first photo only, the rest on request; setting is remembered', async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addCookies([{ name: 'm24_locale', value: 'de', url: BASE }]);
  const page = await ctx.newPage();
  current = page;
  await page.goto(BASE + '/');
  await page.getByLabel('Datensparmodus').check();
  const demo = await json('/properties?countryCode=DE&limit=50');
  const many = demo.data.find((d) => d.isDemo && d.images.length >= 2);
  assert(many, 'no listing with several photos');
  await page.goto(`${BASE}/property/?id=${many.id}`);
  const gallery = page.getByRole('region', { name: /Fotogalerie/ });
  await gallery.locator('img').first().waitFor();
  assert((await gallery.locator('img').count()) === 1, 'more than one photo loaded');
  assert((await gallery.locator('img').first().getAttribute('src')).includes('w=480'), 'not the small copy');
  await page.getByRole('button', { name: new RegExp(`Alle ${many.images.length} Fotos laden`) }).click();
  await page.waitForFunction((n) => document.querySelectorAll('[role=region][aria-label^="Fotogalerie"] img').length >= n, many.images.length);
  await page.reload();
  // The saved choice is applied right after the page becomes interactive.
  await page.waitForFunction(() => document.querySelector('input[type=checkbox]:checked') && document.documentElement.hasAttribute('data-saver'), null, { timeout: 10000 }).catch(() => {});
  assert(await page.getByLabel('Datensparmodus').isChecked(), 'setting not remembered');
  await ctx.close();
});

await step('advertiser numbers on "My listings": aggregated, own listings only', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies([{ name: 'm24_locale', value: 'de', url: BASE }]);
  const page = await ctx.newPage();
  current = page;
  await uiLogin(page, owner.email);
  await page.goto(BASE + '/my-listings/');
  const stats = page.getByRole('region', { name: 'Ihre Zahlen (letzte 30 Tage)' });
  await stats.waitFor();
  const text = await stats.innerText();
  assert(/Online\s*1/.test(text), `stats: ${text}`);
  await page.screenshot({ path: `${SHOTS}/my-listings-stats-de.png` });
  await ctx.close();
});

await step('stop-alerts link: forged signature is refused and changes nothing', async () => {
  const saved = await json('/saved-searches', { method: 'POST', headers: { authorization: `Bearer ${owner.token}` }, body: JSON.stringify({ name: 'Neukölln', params: { place: 'de-berlin-neukoelln' }, alertsEnabled: true }) });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'm24_locale', value: 'de', url: BASE }]);
  const page = await ctx.newPage();
  current = page;
  await page.goto(`${BASE}/alerts/stop/?id=${saved.id}&sig=${'x'.repeat(43)}`);
  await page.getByRole('button', { name: 'Benachrichtigungen beenden' }).click();
  await page.getByText('Dieser Link ist nicht mehr gültig').waitFor();
  const after = await json('/saved-searches', { headers: { authorization: `Bearer ${owner.token}` } });
  assert(after.find((s) => s.id === saved.id).alertsEnabled === true, 'alerts changed by a forged link');
  await ctx.close();
});

await browser.close();
sql(`delete from "User" where email like '%-${stamp}@e2e.local'`);
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
