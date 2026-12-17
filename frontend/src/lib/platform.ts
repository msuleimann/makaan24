/** Runtime platform helpers (web vs. native Capacitor app). */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

/** Builds the app's own link to a listing (SSR page on the web, client page in the app). */
export function listingHref(id: string) {
  return process.env.NEXT_PUBLIC_BUILD_TARGET === 'app' ? `/property/?id=${id}` : `/l/${id}/`;
}
