'use client';

import { useRouter } from 'next/navigation';
import { FiHeart } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { useFavorites } from '@/lib/favorites';
import { useHydrated } from '@/lib/use-hydrated';

/** Save/unsave a listing. Guests are sent to log in and come back to the same page. */
export default function SaveButton({ id, title, variant = 'overlay' }: { id: string; title: string; variant?: 'overlay' | 'inline' }) {
  const { dict, fmt } = useI18n();
  const { ids, toggle } = useFavorites();
  const router = useRouter();
  const saved = ids.has(id);
  const hydrated = useHydrated(); // server-rendered cards: no silent taps before the page is interactive
  const onClick = async () => {
    const ok = await toggle(id);
    if (!ok) router.push(`/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  };
  const label = fmt(saved ? dict.ux.results.unsaveAria : dict.ux.results.saveAria, { title });
  if (variant === 'inline') {
    return (
      <button type="button" onClick={onClick} disabled={!hydrated} aria-pressed={saved} aria-label={label} className="btn-secondary">
        <FiHeart className={`h-4 w-4 ${saved ? 'fill-copper-500 text-copper-500' : ''}`} aria-hidden />
        {saved ? dict.ux.results.saved2 : dict.ux.results.save}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!hydrated}
      aria-pressed={saved}
      aria-label={label}
      className="grid h-11 w-11 place-items-center rounded-full bg-white/95 text-slate-900 transition-colors hover:bg-white disabled:opacity-60 dark:bg-slate-900/90 dark:text-slate-100"
    >
      <FiHeart className={`h-5 w-5 ${saved ? 'fill-copper-500 text-copper-500' : ''}`} aria-hidden />
    </button>
  );
}
