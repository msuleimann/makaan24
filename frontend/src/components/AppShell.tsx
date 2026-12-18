'use client';

import { ReactNode, useEffect } from 'react';
import { I18nProvider, type Locale } from '@/i18n';
import { AuthProvider } from '@/lib/auth';
import { CompareProvider } from '@/lib/compare';
import { DataSaverProvider } from '@/lib/data-saver';
import { FavoritesProvider } from '@/lib/favorites';
import { MarketProvider } from '@/lib/market';
import { ThemeProvider } from '@/lib/theme';
import Banners from './Banners';
import { CompareBar } from './Compare';
import BottomNav from './BottomNav';
import Footer from './Footer';
import Header from './Header';

function useNativeAndPwa() {
  useEffect(() => {
    const isNative = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    if (isNative) {
      document.documentElement.classList.add('native-app');
      import('./native').then((m) => m.initNative()).catch(() => {});
      return;
    }
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`).catch(() => {});
    }
  }, []);
}

export default function AppShell({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  useNativeAndPwa();
  return (
    <ThemeProvider>
      <I18nProvider initialLocale={initialLocale}>
        <AuthProvider>
          <MarketProvider>
          <FavoritesProvider>
          <CompareProvider>
          <DataSaverProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <Banners />
            <main id="main" className="flex-1" tabIndex={-1}>
              {children}
            </main>
            <Footer />
            <CompareBar />
            <BottomNav />
          </div>
          </DataSaverProvider>
          </CompareProvider>
          </FavoritesProvider>
          </MarketProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
