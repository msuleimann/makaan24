import type { Metadata } from 'next';
import { Inter, Tajawal } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { ThemeProvider } from '@/contexts/ThemeContext';

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap'
});

const tajawal = Tajawal({ 
  subsets: ['arabic'],
  weight: ['200', '300', '400', '500', '700', '800', '900'],
  variable: '--font-tajawal',
  display: 'swap'
});

export const metadata: Metadata = {
  title: {
    default: 'مكان24 - منصة العقارات الأولى في سوريا',
    template: '%s | مكان24'
  },
  description: 'اكتشف أفضل العقارات في سوريا مع مكان24. شقق، منازل، فيلات، ومكاتب للبيع والإيجار. منصة موثوقة وآمنة للعقارات.',
  keywords: [
    'عقارات سوريا',
    'شقق للبيع',
    'منازل للإيجار',
    'عقارات دمشق',
    'عقارات حلب',
    'مكان24',
    'عقارات',
    'بيع',
    'إيجار',
    'استثمار عقاري'
  ],
  authors: [{ name: 'مكان24' }],
  creator: 'مكان24',
  publisher: 'مكان24',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://makaan24.com'),
  alternates: {
    canonical: '/',
    languages: {
      'ar-SY': '/ar',
      'en-US': '/en',
    },
  },
  openGraph: {
    type: 'website',
    locale: 'ar_SY',
    url: 'https://makaan24.com',
    title: 'مكان24 - منصة العقارات الأولى في سوريا',
    description: 'اكتشف أفضل العقارات في سوريا مع مكان24. شقق، منازل، فيلات، ومكاتب للبيع والإيجار.',
    siteName: 'مكان24',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'مكان24 - منصة العقارات',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'مكان24 - منصة العقارات الأولى في سوريا',
    description: 'اكتشف أفضل العقارات في سوريا مع مكان24',
    images: ['/og-image.jpg'],
    creator: '@makaan24',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: 'your-google-verification-code',
    yandex: 'your-yandex-verification-code',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={`${inter.variable} ${tajawal.variable}`}>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#2563eb" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
        
        {/* Preload critical fonts */}
        <link
          rel="preload"
          href="/fonts/tajawal-v9-arabic-regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        
        {/* DNS prefetch for external domains */}
        <link rel="dns-prefetch" href="//fonts.googleapis.com" />
        <link rel="dns-prefetch" href="//fonts.gstatic.com" />
        
        {/* Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "RealEstateAgent",
              "name": "مكان24",
              "description": "منصة العقارات الأولى في سوريا",
              "url": "https://makaan24.com",
              "logo": "https://makaan24.com/logo.png",
              "contactPoint": {
                "@type": "ContactPoint",
                "telephone": "+963-11-123-4567",
                "contactType": "customer service",
                "availableLanguage": ["Arabic", "English"]
              },
              "address": {
                "@type": "PostalAddress",
                "streetAddress": "شارع الثورة",
                "addressLocality": "دمشق",
                "addressCountry": "SY"
              },
              "sameAs": [
                "https://facebook.com/makaan24",
                "https://twitter.com/makaan24",
                "https://instagram.com/makaan24"
              ]
            })
          }}
        />
      </head>
      <body className={`font-arabic antialiased bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100`}>
        <ThemeProvider>
          <div className="min-h-screen flex flex-col">
            <Header />
            <main className="flex-1">
              {children}
            </main>
            <Footer />
          </div>
        </ThemeProvider>
        
        {/* Performance monitoring */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Basic performance monitoring
              window.addEventListener('load', function() {
                if ('performance' in window) {
                  const perfData = performance.getEntriesByType('navigation')[0];
                  console.log('Page load time:', perfData.loadEventEnd - perfData.loadEventStart, 'ms');
                }
              });
            `
          }}
        />
      </body>
    </html>
  );
}

