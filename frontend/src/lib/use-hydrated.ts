import { useEffect, useState } from 'react';

/**
 * False in server-rendered HTML and until React has attached its handlers, then true.
 * Buttons that only work with JavaScript use it to stay visibly disabled instead of ignoring taps.
 */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
