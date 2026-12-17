import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import AppShell from '@/components/AppShell';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Makaan24 — مكان24', template: '%s · Makaan24' },
  description:
    'Makaan24: عقارات للبيع والإيجار في سوريا وألمانيا · Immobilien kaufen und mieten · Property for sale and rent.',
  applicationName: 'Makaan24',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title: 'Makaan24', statusBarStyle: 'default' },
  openGraph: { type: 'website', siteName: 'Makaan24', images: ['/icons/og-image.png'] },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#020617' },
  ],
};


export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Web build: render per request so every response carries a fresh CSP nonce (see middleware.web.ts).
  const nonce = process.env.NEXT_PUBLIC_BUILD_TARGET === 'web' ? ((await headers()).get('x-nonce') ?? undefined) : undefined;
  return (
    <html lang="de" dir="ltr" data-default-locale={process.env.NEXT_PUBLIC_DEFAULT_LOCALE || 'de'} suppressHydrationWarning>
      <head>
        {/* Applies saved language/theme before first paint; must be synchronous to avoid a flash (external file, allowed by the CSP nonce). */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/boot.js" nonce={nonce} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
