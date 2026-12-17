/**
 * Two build targets from one code base:
 *  - BUILD_TARGET=web (default): Node server (`output: 'standalone'`) with server-rendered
 *    listing pages (/l/[id]), sitemap.xml and robots.txt for search engines.
 *  - BUILD_TARGET=app: static export for Capacitor (Android/iOS). Files named *.web.ts(x)
 *    are excluded, listings open via the client page /property/?id=.
 */
const buildId = process.env.BUILD_ID || new Date().toISOString().replace(/\D/g, '').slice(0, 12);
const target = process.env.BUILD_TARGET === 'app' ? 'app' : 'web';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: target === 'app' ? 'export' : 'standalone',
  pageExtensions: target === 'app' ? ['tsx', 'ts'] : ['web.tsx', 'web.ts', 'tsx', 'ts'],
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BUILD_TARGET: target, NEXT_PUBLIC_BUILD_ID: buildId },
};

module.exports = nextConfig;
