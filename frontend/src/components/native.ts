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

  // Deep links (makaan24://verify-email/?token=… or https://<domain>/l/<id>/) open inside the app.
  App.addListener('appUrlOpen', ({ url }) => {
    const target = deepLinkPath(url);
    if (target) window.location.assign(target);
  });

  // Android back button: go back in history, exit on the home screen.
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack && window.location.pathname !== '/') window.history.back();
    else App.exitApp();
  });
}

const ALLOWED = /^\/(verify-email|reset-password|setup-account|confirm-email|messages|notifications|listings\/edit|my-listings|account|search|property)\/?$/;

/** Maps an incoming link to an in-app path; unknown targets are ignored (no open redirect). */
export function deepLinkPath(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  // makaan24://l/<id> → host "l", path "/<id>"; https://…/l/<id>/ → path "/l/<id>/"
  const path = u.protocol === 'makaan24:' ? `/${u.host}${u.pathname}` : u.pathname;
  const listing = path.match(/^\/l\/([0-9a-f-]{36})\/?$/i);
  if (listing) return `/property/?id=${listing[1]}`;
  const clean = path.replace(/\/+$/, '') || '/';
  if (clean === '/' ) return '/';
  if (!ALLOWED.test(clean)) return null;
  return `${clean}/${u.search}`;
}
