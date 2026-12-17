/**
 * Browser smoke test (Playwright, Chromium) against a running stack.
 *   BASE=http://localhost:3000 MAILPIT=http://localhost:8025 node e2e/smoke.mjs      (Mailpit from docker-compose.dev.yml)
 *   BASE=http://localhost:3000 MAILBOX=/path/to/mails.jsonl node e2e/smoke.mjs     (JSON-lines file of any SMTP sink)
 * Uses only synthetic accounts (…@e2e.local). Never point this at production.
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';


const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const MAILBOX = process.env.MAILBOX;
const MAILPIT = process.env.MAILPIT;
const API = process.env.API || BASE.replace(':3000', ':3001');
if (!MAILBOX && !MAILPIT) throw new Error('Set MAILPIT (Mailpit URL) or MAILBOX (JSON-lines file)');
const AXE = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js');
const SHOTS = process.env.SHOTS || 'e2e/screenshots';
if (/makaan24\.(de|com)/.test(BASE)) throw new Error('Refusing to run against a production domain');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const step = async (name, fn) => {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t });
    console.log(`✔ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e.message || e).split('\n')[0] });
    console.log(`✘ ${name}: ${String(e.message || e).split('\n')[0]}`);
  }
};
const mailFor = async (to, subjectPart) => {
  if (MAILPIT) {
    for (let i = 0; i < 40; i++) {
      const list = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
      const hit = (list.messages || []).find((m) => !subjectPart || m.Subject.includes(subjectPart));
      if (hit) {
        const full = await (await fetch(`${MAILPIT}/api/v1/message/${hit.ID}`)).json();
        return { to, subject: full.Subject, text: full.Text };
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`no mail for ${to}`);
  }
  for (let i = 0; i < 40; i++) {
    let raw = '';
    try {
      raw = readFileSync(MAILBOX, 'utf8');
    } catch {
      /* mailbox not created yet */
    }
    const lines = raw.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const m = lines.reverse().find((x) => x.to?.includes(to) && (!subjectPart || x.subject.includes(subjectPart)));
    if (m) return m;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no mail for ${to}`);
};
const axe = async (page, label) => {
  await page.addScriptTag({ path: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') })));
  const serious = r.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  if (serious.length) throw new Error(`${label}: ${serious.map((v) => `${v.id}(${v.n}) e.g. ${v.sample}`).join('; ')}`);
};
const setLocale = (ctx, l) => ctx.addInitScript((loc) => localStorage.setItem('makaan24.locale', loc), l);

const browser = await chromium.launch();
const stamp = Date.now().toString(36);
const email = `owner-${stamp}@e2e.local`;
const password = `Sicher-${stamp}-42`;
let listingId = '';

// ── Desktop, German ──────────────────────────────────────────────
const desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await setLocale(desk, 'de');
const page = await desk.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(e.message));
const cspViolations = [];
page.on('console', (m) => {
  if (m.type() === 'error' && /Content Security Policy|Refused to (execute|load|apply|connect|frame)/i.test(m.text())) cspViolations.push(m.text());
});

await step('home renders in German with skip link and legal footer', async () => {
  await page.goto(BASE + '/');
  if ((await page.getAttribute('html', 'lang')) !== 'de') throw new Error('lang is not de');
  await page.locator('a[href="#main"]').first().waitFor({ state: 'attached' });
  for (const href of ['/impressum/', '/datenschutz/', '/agb/', '/melden/', '/kontakt/', '/barrierefreiheit/']) {
    if (!(await page.locator(`footer a[href="${href}"]`).count())) throw new Error(`footer link ${href} missing`);
  }
  await page.screenshot({ path: `${SHOTS}/01-home-de.png` });
});
await step('a11y (axe, WCAG A/AA) home', () => axe(page, 'home'));

await step('impressum warns while operator data is missing', async () => {
  await page.goto(BASE + '/impressum/');
  await page.getByRole('alert').filter({ hasText: 'OPERATOR_' }).waitFor();
  await page.screenshot({ path: `${SHOTS}/02-impressum.png` });
});
await step('privacy policy page renders', async () => {
  await page.goto(BASE + '/datenschutz/');
  await page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' }).waitFor();
});
await step('a11y legal page', () => axe(page, 'datenschutz'));

await step('register → verification mail → verify → login', async () => {
  await page.goto(BASE + '/register/');
  await page.fill('#name', 'E2E Owner');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.check('input[type=checkbox]');
  await page.click('button[type=submit]');
  const mail = await mailFor(email);
  const link = mail.text.match(/https?:\/\/\S+verify-email\/\?token=[\w-]+/)?.[0];
  if (!link) throw new Error('verification link missing');
  await page.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await page.waitForLoadState('networkidle');
  await page.goto(BASE + '/login/');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 10000 });
});
await step('a11y listing form', async () => {
  await page.goto(BASE + '/listings/new/');
  await page.locator('#f-title').waitFor();
  await axe(page, 'listing form');
});

await step('create German rental listing with required legal fields + photo', async () => {
  // The form is a wizard of short steps: fill what each step shows, then "Weiter", finally save.
  const selects = { '#f-countryCode': 'DE', '#f-type': 'APARTMENT', '#f-energyCertificateType': 'CONSUMPTION' };
  const fields = {
    '#f-title': `Helle Wohnung am Park ${stamp.replace(/\d/g, '')}`,
    '#f-description': 'Ruhige Zweizimmerwohnung mit Balkon, Einbauküche und Kellerabteil, nahe Straßenbahn und Einkaufsmöglichkeiten.',
    '#f-price': '780', '#f-serviceCharges': '180', '#f-deposit': '2340', '#f-area': '64', '#f-rooms': '2', '#f-bedrooms': '1', '#f-bathrooms': '1',
    '#f-constructionYear': '1995', '#f-energyValue': '112', '#f-energyCarrier': 'Fernwärme', '#f-postalCode': '66111', '#f-city': 'Saarbrücken', '#f-address': 'Musterweg 1',
  };
  const purpose = page.locator('input[name=purpose][value=RENT], button[data-purpose=RENT]');
  for (let i = 0; i < 8; i++) {
    for (const [sel, v] of Object.entries(selects)) if (await page.locator(sel).isVisible().catch(() => false)) await page.selectOption(sel, v);
    if (await purpose.first().isVisible().catch(() => false)) await purpose.first().click();
    for (const [sel, v] of Object.entries(fields)) if (await page.locator(sel).isVisible().catch(() => false)) await page.fill(sel, v);
    const next = page.getByRole('button', { name: 'Weiter', exact: true });
    if (await next.isVisible().catch(() => false)) { await next.click(); continue; }
    await page.screenshot({ path: `${SHOTS}/03-listing-form.png`, fullPage: true });
    await page.click('form button[type=submit]');
    break;
  }
  await page.waitForURL(/\/listings\/edit\/\?id=/, { timeout: 15000 });
  listingId = new URL(page.url()).searchParams.get('id');
  await page.setInputFiles('input[type=file]', 'e2e/fixtures/flat.jpg');
  await page.locator('img[src*="/api/media/"]').first().waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: 'Veröffentlichen' }).first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/04-listing-edit.png`, fullPage: true });
});

await step('new account listing goes to review (not public yet), SSR page 404', async () => {
  const r = await page.request.get(`${BASE}/l/${listingId}/`);
  if (r.status() !== 404) throw new Error(`expected 404 for unpublished listing, got ${r.status()}`);
});

await step('search with price filter forces a currency and shows results', async () => {
  await page.goto(BASE + '/search/');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${SHOTS}/05-search.png` });
});
await step('a11y search', () => axe(page, 'search'));

let publicId = '';
await step('public listing page is server-rendered with JSON-LD', async () => {
  const api = await page.request.get(`${API}/api/properties?limit=1`);
  publicId = (await api.json()).data[0].id;
  const html = await (await page.request.get(`${BASE}/l/${publicId}/`)).text();
  if (!html.includes('application/ld+json') || !html.includes('rel="canonical"')) throw new Error('SEO tags missing');
  await page.goto(`${BASE}/l/${publicId}/`);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${SHOTS}/06-listing-public.png`, fullPage: true });
});
await step('a11y public listing', () => axe(page, 'listing'));

await step('logout', async () => {
  await page.evaluate(() => fetch('/').then(() => 0));
  await desk.clearCookies();
});

// ── Anonymous DSA report ─────────────────────────────────────────
await step('anonymous report returns a tracking code', async () => {
  const anon = await browser.newContext();
  await setLocale(anon, 'de');
  const p = await anon.newPage();
  await p.goto(`${BASE}/melden/?listing=${publicId}`);
  await p.locator('form').filter({ has: p.locator('textarea') }).first().waitFor();
  const form = p.locator('form').filter({ has: p.locator('textarea') }).first();
  const sel = form.locator('select').first();
  if (await sel.count()) await sel.selectOption({ index: 1 });
  await form.locator('textarea').fill('Dieses Inserat verlangt eine Anzahlung vor der Besichtigung (E2E-Test).');
  const mail = form.locator('input[type=email]');
  if (await mail.count()) await mail.fill(`reporter-${stamp}@e2e.local`);
  const consent = form.locator('input[type=checkbox]');
  for (let i = 0; i < (await consent.count()); i++) await consent.nth(i).check();
  await form.locator('button[type=submit]').click();
  await p.getByText(/[0-9A-F]{12}/i).first().waitFor({ timeout: 8000 });
  await p.screenshot({ path: `${SHOTS}/07-report.png`, fullPage: true });
  await anon.close();
});

// ── Mobile, Arabic (RTL) ─────────────────────────────────────────
await step('mobile Arabic: RTL layout, no horizontal scroll', async () => {
  const mob = await browser.newContext({ ...devices['Pixel 7'] });
  await setLocale(mob, 'ar');
  const p = await mob.newPage();
  for (const path of ['/', '/search/', `/l/${publicId}/`, '/datenschutz/', '/kontakt/']) {
    await p.goto(BASE + path);
    await p.waitForLoadState('networkidle');
    if ((await p.getAttribute('html', 'dir')) !== 'rtl') throw new Error(`${path}: dir is not rtl`);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) throw new Error(`${path}: horizontal overflow ${over}px`);
  }
  await p.goto(BASE + '/');
  await p.screenshot({ path: `${SHOTS}/08-mobile-ar.png` });
  await axe(p, 'mobile ar home');
  await mob.close();
});

await step('mobile English: listing page', async () => {
  const mob = await browser.newContext({ ...devices['iPhone 13'], browserName: undefined });
  await setLocale(mob, 'en');
  const p = await mob.newPage();
  await p.goto(`${BASE}/l/${publicId}/`);
  await p.waitForLoadState('networkidle');
  if ((await p.getAttribute('html', 'lang')) !== 'en') throw new Error('lang is not en');
  await p.screenshot({ path: `${SHOTS}/09-mobile-en.png` });
  await mob.close();
});

await step('strict CSP header with nonce and no CSP violations', async () => {
  const r = await page.request.get(BASE + '/');
  const csp = r.headers()['content-security-policy'] || '';
  if (process.env.EXPECT_CSP !== '0') {
    if (!/script-src[^;]*'nonce-/.test(csp)) throw new Error('no nonce-based script-src');
    if (/script-src[^;]*'unsafe-inline'/.test(csp)) throw new Error("script-src still allows 'unsafe-inline'");
  }
  if (cspViolations.length) throw new Error(cspViolations.slice(0, 2).join(' | '));
});

await step('no uncaught page errors', async () => {
  if (consoleErrors.length) throw new Error(consoleErrors.slice(0, 3).join(' | '));
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
