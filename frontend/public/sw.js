/*
 * Makaan24 service worker: offline app shell + cached public listing photos.
 * Privacy rules:
 *  - API responses (/api/*) are never cached, except public photos under /api/media/ WITHOUT a signature.
 *  - Signed (private, unpublished) photo URLs are never stored.
 *  - Only GET navigations of public pages are cached; account/admin/messages pages are not.
 *  - On logout the page sends {type:'clear'} and all caches are removed.
 * The version comes from the registration URL (/sw.js?v=<build id>), so every deploy gets fresh caches.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const SHELL = `makaan24-shell-${VERSION}`;
const IMAGES = `makaan24-img-${VERSION}`;
const MAX_IMAGES = 150;
const PRECACHE = ['/', '/search/', '/manifest.webmanifest', '/icons/icon-192.png'];
const PRIVATE_PAGES = /^\/(account|alerts|admin|messages|my-listings|listings|favorites|notifications|verify-email|reset-password|setup-account|confirm-email)(\/|$)/;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, IMAGES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'clear') {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_IMAGES; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Public listing photos: cache-first, bounded. Signed URLs (private drafts) bypass the cache entirely.
  if (url.pathname.includes('/api/media/')) {
    if (url.searchParams.has('sig')) return;
    event.respondWith(
      caches.open(IMAGES).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        const cc = res.headers.get('Cache-Control') || '';
        if (res.ok && cc.includes('public')) cache.put(req, res.clone()).then(() => trim(cache));
        return res;
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    const cacheable = !PRIVATE_PAGES.test(url.pathname) && !url.search;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (cacheable && res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match(url.pathname)) || caches.match('/')),
    );
    return;
  }

  // Static build assets: stale-while-revalidate.
  event.respondWith(
    caches.open(SHELL).then(async (cache) => {
      const hit = await cache.match(req);
      const net = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
