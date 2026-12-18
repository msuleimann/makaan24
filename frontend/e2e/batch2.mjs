/**
 * Listing wizard, offline publishing, ownership protection, favourites and moderation by an administrator.
 *   BASE=http://localhost:3000 MAILBOX=/path/mails.jsonl DATABASE_URL=… node e2e/batch2.mjs
 * Creates synthetic accounts (@e2e.local) in the DEVELOPMENT database and promotes one to ADMIN there.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const { authenticator } = require('../../backend/node_modules/otplib');
const BASE = process.env.BASE || 'http://localhost:3000';
const API = process.env.API || BASE.replace(':3000', ':3001') + '/api';
const MAILBOX = process.env.MAILBOX;
const DB = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS || 'e2e/screenshots/batch2';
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
const owner = await account('owner');
const other = await account('other');
await json('/account', { method: 'PATCH', headers: { authorization: `Bearer ${owner.token}` }, body: JSON.stringify({ publicPhone: '+963 944 123456' }) });
let listingId = '';

await step('wizard: five short steps, Syrian listing, Arabic digits, survives losing the connection', async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => localStorage.setItem('makaan24.locale', 'ar'));
  const page = await ctx.newPage();
  current = page;
  await uiLogin(page, owner.email);
  await page.goto(BASE + '/listings/new/');
  await page.getByText('الخطوة 1 من 5').waitFor();
  await page.selectOption('#f-countryCode', 'SY');
  await page.selectOption('#f-type', 'APARTMENT');
  await page.getByRole('button', { name: 'للبيع' }).click();
  await page.fill('#f-title', 'شقة واسعة في المالكي للبيع');
  await page.fill('#f-description', 'شقة بثلاث غرف نوم وصالونين، إطلالة مفتوحة، قريبة من الحدائق والمدارس. اختبار آلي.');
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByText('الخطوة 2 من 5').waitFor();
  assert(!(await page.locator('#f-postalCode').count()), 'postcode field shown for Syria');
  await page.fill('#f-city', 'دمشق');
  await page.fill('#f-district', 'المالكي');
  await page.fill('#f-address', 'شارع تجريبي 5');
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByText('الخطوة 3 من 5').waitFor();
  const currencies = await page.$$eval('#f-currency option', (o) => o.map((x) => x.value));
  assert(JSON.stringify(currencies) === '["USD","SYP"]', `currencies ${currencies}`);
  await page.fill('#f-price', '١٥٠٬٠٠٠');
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.fill('#f-area', '١٨٠');
  await page.fill('#f-rooms', '5');
  await page.fill('#f-bedrooms', '3');
  await page.fill('#f-bathrooms', '2');
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByText('الخطوة 5 من 5').waitFor();
  await page.getByText('+963 944 123456').waitFor();
  await page.getByLabel('إتاحة التواصل عبر واتساب أيضاً').isDisabled().then((d) => assert(d, 'WhatsApp enabled before phone is shown'));
  await page.getByLabel('إظهار رقم هاتفي العام').check();
  await page.getByLabel('إتاحة التواصل عبر واتساب أيضاً').check();
  // Connection drops exactly when saving (the request to the API fails at network level).
  const block = (r) => (r.request().method() === 'POST' ? r.abort('internetdisconnected') : r.continue());
  await page.route('**/api/properties', block);
  await page.getByRole('button', { name: 'حفظ المسودة وإضافة الصور' }).click();
  await page.getByText('لا يوجد اتصال').waitFor();
  const draft = await page.evaluate(() => localStorage.getItem('makaan24.listingDraft'));
  assert(draft && draft.includes('المالكي'), 'draft not stored on the device');
  // A reload while offline keeps everything (same device).
  await page.reload();
  await page.getByText('الخطوة 5 من 5').waitFor();
  assert((await page.locator('#f-title').inputValue()) === 'شقة واسعة في المالكي للبيع', 'title lost');
  await page.getByRole('button', { name: 'حفظ المسودة وإضافة الصور' }).click();
  await page.getByText('لا يوجد اتصال').waitFor();
  // Back online: the form is sent automatically, exactly once.
  await page.unroute('**/api/properties', block);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForURL(/listings\/edit\/\?id=/);
  listingId = new URL(page.url()).searchParams.get('id');
  const saved = await json(`/properties/${listingId}`, { headers: { authorization: `Bearer ${owner.token}` } });
  assert(saved.price === 150000 && saved.area === 180 && saved.currency === 'USD', `saved ${saved.price} ${saved.area} ${saved.currency}`);
  assert(saved.place.districtKey === 'sy-damascus-malki', `place ${JSON.stringify(saved.place)}`);
  assert(saved.showWhatsapp === true, 'WhatsApp consent not saved');
  await page.setInputFiles('input[type=file]', 'e2e/fixtures/flat.jpg');
  await page.locator('img[src*="/api/media/"]').first().waitFor({ timeout: 20000 });
  await page.getByRole('link', { name: 'معاينة' }).click();
  await page.getByRole('heading', { level: 1, name: /المالكي/ }).waitFor();
  await page.screenshot({ path: `${SHOTS}/wizard-preview-ar.png` });
  await page.goBack();
  await page.getByRole('button', { name: /نشر/ }).first().click();
  await page.waitForTimeout(800);
  const after = await json(`/properties/${listingId}`, { headers: { authorization: `Bearer ${owner.token}` } });
  assert(after.status === 'PUBLISHED' || after.status === 'PENDING_REVIEW', `status ${after.status}`);
  await ctx.close();
});

await step('another user cannot open the edit page or change the listing', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('makaan24.locale', 'de'));
  const page = await ctx.newPage();
  current = page;
  await uiLogin(page, other.email);
  await page.goto(`${BASE}/listings/edit/?id=${listingId}`);
  await page.getByText(/existiert nicht|nicht mehr verfügbar|nicht gefunden|Keine Berechtigung|cannot modify/i).first().waitFor();
  assert(!(await page.locator('#f-title').count()), 'edit form shown to another user');
  const r = await fetch(`${API}/properties/${listingId}`, { method: 'PATCH', headers: { 'content-type': 'application/json', authorization: `Bearer ${other.token}` }, body: JSON.stringify({ price: 1 }) });
  assert(r.status === 403, `API allowed change: ${r.status}`);
  await ctx.close();
});

await step('favourites: save from the result card, appears under Favourites', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await ctx.addInitScript(() => localStorage.setItem('makaan24.locale', 'de'));
  const page = await ctx.newPage();
  current = page;
  await uiLogin(page, other.email);
  // Slow phone: the saved list arrives after the tap. The tap must win (regression test for a race).
  // Request reaches the server at once (before the tap); only the answer is late.
  await page.route('**/api/favorites/ids', async (r) => { const res = await r.fetch(); await new Promise((ok) => setTimeout(ok, 2500)); await r.fulfill({ response: res }); });
  await page.goto(`${BASE}/search/?country=SY&place=sy-damascus-mezzeh`);
  const first = page.locator('article').first();
  const title = await first.locator('h3').innerText();
  await first.getByRole('button', { name: /merken/ }).click();
  await first.getByRole('button', { name: /nicht mehr merken/ }).waitFor();
  await page.waitForTimeout(3000); // the delayed list has arrived by now
  assert(await first.getByRole('button', { name: /nicht mehr merken/ }).isVisible(), 'tap undone by the late list');
  await page.goto(BASE + '/favorites/');
  await page.getByText(title).first().waitFor();
  await ctx.close();
});

await step('report → administrator decides with a reason → recorded in the audit log', async () => {
  const admin = await account('admin');
  sql(`update "User" set role = 'ADMIN' where email = '${admin.email}'`);
  const relog = await json('/auth/login', { method: 'POST', body: JSON.stringify({ email: admin.email, password: PASSWORD }) });
  const setup = await json('/account/mfa/setup', { method: 'POST', headers: { authorization: `Bearer ${relog.accessToken}` }, body: JSON.stringify({ password: PASSWORD }) });
  await json('/account/mfa/enable', { method: 'POST', headers: { authorization: `Bearer ${relog.accessToken}` }, body: JSON.stringify({ code: authenticator.generate(setup.secret) }) });
  const rep = await json('/reports', { method: 'POST', body: JSON.stringify({ targetType: 'LISTING', targetId: listingId, category: 'fraud', explanation: 'Der Anbieter verlangt eine Anzahlung vor der Besichtigung (Test).', goodFaith: true }) });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('makaan24.locale', 'de'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('   page error:', e.message.slice(0, 300)));
  current = page;
  await uiLogin(page, admin.email, () => authenticator.generate(setup.secret));
  await page.goto(BASE + '/admin/');
  await page.getByRole('tab', { name: /Meldungen/ }).click();
  const item = page.locator('li', { hasText: rep.trackingCode });
  await item.waitFor();
  await item.getByRole('button', { name: /Inserat entfernen/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('Vorkasse vor Besichtigung bestätigt (Test).');
  await dialog.getByRole('button', { name: /Inserat entfernen/ }).click();
  await page.getByText(/Erledigt|Gespeichert|Done/).first().waitFor();
  const status = await json(`/reports/${rep.trackingCode}`);
  assert(status.status === 'ACTION_TAKEN' && /Vorkasse/.test(status.decisionReason), `report ${JSON.stringify(status)}`);
  await page.getByRole('tab', { name: /Protokoll|Audit/ }).click();
  await page.getByText('moderation.report_remove_listing').first().waitFor();
  await page.screenshot({ path: `${SHOTS}/admin-audit-de.png` });
  await ctx.close();
});

await browser.close();
sql(`delete from "User" where email like '%-${stamp}@e2e.local'`);
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
