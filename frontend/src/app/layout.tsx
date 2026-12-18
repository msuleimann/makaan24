import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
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
    { media: '(prefers-color-scheme: light)', color: '#F7F6F2' },
    { media: '(prefers-color-scheme: dark)', color: '#141816' },
  ],
};


const LOCALES = ['ar', 'de', 'en'] as const;
type L = (typeof LOCALES)[number];
const defaultLocale: L = (LOCALES as readonly string[]).includes(process.env.NEXT_PUBLIC_DEFAULT_LOCALE ?? '') ? (process.env.NEXT_PUBLIC_DEFAULT_LOCALE as L) : 'de';

async function serverLocale(): Promise<L> {
  const saved = (await cookies()).get('m24_locale')?.value;
  if (saved && (LOCALES as readonly string[]).includes(saved)) return saved as L;
  const accept = ((await headers()).get('accept-language') ?? '').slice(0, 2).toLowerCase();
  return (LOCALES as readonly string[]).includes(accept) ? (accept as L) : defaultLocale;
}

const apiOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').origin;
  } catch {
    return '';
  }
})();

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Web build: render per request so every response carries a fresh CSP nonce (see middleware.web.ts).
  const web = process.env.NEXT_PUBLIC_BUILD_TARGET === 'web';
  const nonce = web ? ((await headers()).get('x-nonce') ?? undefined) : undefined;
  // Web: render the first HTML in the visitor's language (cookie set by the client, else the browser language),
  // so nothing jumps after loading. The static app build starts with the default and switches on the device.
  const locale = web ? await serverLocale() : defaultLocale;
  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} data-default-locale={defaultLocale} suppressHydrationWarning>
      <head>
        {/* Applies saved language/theme before first paint; must be synchronous to avoid a flash (external file, allowed by the CSP nonce). */}
        {/* Browsers hide the CSP nonce attribute from React after parsing, but retain script.nonce. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/boot.js" nonce={nonce} suppressHydrationWarning />
        {/* Open the connection to the API early: results and photos come from there (two pools: credentialed fetch, anonymous images). */}
        {apiOrigin && <link rel="preconnect" href={apiOrigin} crossOrigin="use-credentials" />}
        {apiOrigin && <link rel="preconnect" href={apiOrigin} />}
      </head>
      <body>
        <AppShell initialLocale={locale}>{children}</AppShell>
      </body>
    </html>
  );
}
