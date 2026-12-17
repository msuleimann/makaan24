import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

/** Native-only setup for the Android/iOS app. */
export async function initNative() {
  try {
    const dark = document.documentElement.classList.contains('dark');
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch {
    /* status bar not available */
  }
  await SplashScreen.hide().catch(() => {});

  // Android back button: go back in history, exit on the home screen.
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack && window.location.pathname !== '/') window.history.back();
    else App.exitApp();
  });
}
