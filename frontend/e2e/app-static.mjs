/**
 * Static app build (BUILD_TARGET=app, as packaged by Capacitor) served from out/ – checks that the key
 * pages work without a web server: search with a shared link, listing detail via ?id=, comparison, map.
 *   (cd out && python3 -m http.server 3005) & APP=http://localhost:3005 node e2e/app-static.mjs
 * The local API only allows its configured origins; this test adds the CORS header in the browser
 * layer for the test origin instead of changing server settings.
 */
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP || 'http://localhost:3005';
const API = process.env.API || 'http://localhost:3001';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'] });
await ctx.addInitScript(() => localStorage.setItem('makaan24.locale', 'ar'));
await ctx.route(`${API}/**`, async (route) => {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': APP, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE', 'access-control-allow-credentials': 'true' } });
  const res = await route.fetch();
  await route.fulfill({ response: res, headers: { ...res.headers(), 'access-control-allow-origin': APP, 'access-control-allow-credentials': 'true' } });
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let ok = 0, fail = 0;
const step = async (name, fn) => { try { await fn(); ok++; console.log('✔ ' + name); } catch (e) { fail++; console.log('✘ ' + name + ': ' + String(e.message).split('\n')[0]); } };

await step('shared search link opens the same filters (Mezzeh, ≤ 80,000 USD)', async () => {
  await page.goto(`${APP}/search/?place=sy-damascus-mezzeh&purpose=SALE&currency=USD&maxPrice=80000`);
  await page.locator('article').first().waitFor();
  const n = await page.locator('article').count();
  if (n < 1) throw new Error('no results');
});
await step('listing detail via /property/?id=', async () => {
  await page.locator('article').first().locator('h3 a').click();
  await page.waitForURL(/\/property\/\?id=/);
  await page.locator('h1').waitFor();
});
await step('comparison kept on the device opens without a server', async () => {
  await page.getByRole('button', { name: /إلى المقارنة/ }).click();
  await page.goto(`${APP}/compare/`);
  await page.locator('tbody tr').first().waitFor();
});
await step('map view loads its markers', async () => {
  await page.goto(`${APP}/search/?country=SY&view=map`);
  await page.locator('.m24-pin').first().waitFor();
});
await b.close();
const real = errors.filter((e) => !/Failed to fetch|NetworkError/.test(e));
if (real.length) { console.log('page errors:', real); fail++; }
console.log(`\n${ok}/${ok + fail} passed`);
process.exit(fail ? 1 : 0);
