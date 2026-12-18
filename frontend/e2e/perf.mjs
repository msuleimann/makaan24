/**
 * Repeatable performance measurement (lab conditions, not field data).
 * Returning Arabic-speaking visitor, mobile 390×844, CPU slowed 4×, network "slow 4G" (150 ms RTT, 1.6 Mbit/s down, 750 kbit/s up), cold cache.
 * Reports the median of RUNS loads per page: FCP, LCP, CLS, transferred KB, JS KB, request count.
 *   BASE=http://localhost:3000 RUNS=3 node e2e/perf.mjs
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const API = process.env.API || BASE.replace(':3000', ':3001');
const RUNS = Number(process.env.RUNS || 3);
const first = await (await fetch(`${API}/api/properties?limit=1`)).json();
const pages = [['home', '/'], ['search', '/search/'], ['detail', `/l/${first.data[0].id}/`]];

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const browser = await chromium.launch();
const out = {};
for (const [name, path] of pages) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    // Returning visitor who chose Arabic (localStorage + cookie, as the app sets them).
    await ctx.addCookies([{ name: 'm24_locale', value: 'ar', url: BASE }]);
    await ctx.addInitScript(() => {
      localStorage.setItem('makaan24.locale', 'ar');
      window.__perf = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0, js = 0, reqs = 0;
    cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; reqs++; });
    const types = new Map();
    cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
    cdp.on('Network.loadingFinished', (e) => { if (types.get(e.requestId) === 'Script') js += e.encodedDataLength; });
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0, ...window.__perf }));
    runs.push({ ...m, kb: bytes / 1024, jsKb: js / 1024, reqs });
    await ctx.close();
  }
  out[name] = Object.fromEntries(['fcp', 'lcp', 'cls', 'kb', 'jsKb', 'reqs'].map((k) => [k, Math.round(median(runs.map((r) => r[k])) * (k === 'cls' ? 1000 : 1)) / (k === 'cls' ? 1000 : 1)]));
}
await browser.close();
console.log(JSON.stringify(out, null, 2));
