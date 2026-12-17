import type { Metadata, Viewport } from 'next';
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

// Applies saved language/theme before first paint to avoid a flash of the wrong direction or colors.
const bootScript = `(function(){try{var l=localStorage.getItem('makaan24.locale')||(navigator.language||'').slice(0,2);
if(['ar','de','en'].indexOf(l)<0)l='${process.env.NEXT_PUBLIC_DEFAULT_LOCALE || 'ar'}';document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';
var t=localStorage.getItem('makaan24.theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
