import { isNativeApp } from './platform';

/**
 * Stores the refresh token in the platform keychain/keystore on iOS/Android.
 * On the web nothing is stored by JavaScript: the refresh token lives in an HttpOnly cookie.
 */
const KEY = 'm24_refresh';

async function plugin() {
  const mod = await import('@aparajita/capacitor-secure-storage');
  return mod.SecureStorage;
}

export const secureStore = {
  async get(): Promise<string | null> {
    if (!isNativeApp()) return null;
    try {
      return ((await (await plugin()).get(KEY)) as string | null) ?? null;
    } catch {
      return null;
    }
  },
  async set(value: string | null) {
    if (!isNativeApp()) return;
    const s = await plugin();
    if (value) await s.set(KEY, value);
    else await s.remove(KEY).catch(() => {});
  },
};
