import { NextRequest, NextResponse } from 'next/server';

/**
 * Per-request Content-Security-Policy with a nonce (web build only; the app build has no server).
 * Next.js reads the nonce from the request's CSP header and adds it to its own inline scripts,
 * so 'unsafe-inline' is not needed for scripts.
 */
export function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === 'development';
  // The API may live on another origin (local development, separate API domain).
  const api = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').origin;
    } catch {
      return '';
    }
  })();
  // Map tiles (opt-in map on the search page). Configurable; see docs/DEPENDENCIES.md.
  const tiles = (() => {
    try {
      return new URL((process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png').replace(/\{[a-z]\}/g, 'a')).origin;
    } catch {
      return '';
    }
  })();
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${api ? ` ${api}` : ''}${tiles ? ` ${tiles}` : ''}`,
    "font-src 'self'",
    `connect-src 'self'${api ? ` ${api}` : ''}${dev ? ' ws:' : ''}`,
    'frame-src https://www.openstreetmap.org',
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...((process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https://') ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp);
  return res;
}

export const config = {
  // Static assets do not need a CSP of their own; skip them for speed.
  matcher: [{ source: '/((?!_next/static|_next/image|icons/|favicon|sw.js|manifest.webmanifest|robots.txt|sitemap.xml).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }] }],
};
