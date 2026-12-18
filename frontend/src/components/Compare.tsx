'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { FiCheck, FiColumns, FiPlus } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { COMPARE_MAX, useCompare } from '@/lib/compare';
import { plural } from '@/lib/plural';
import { useHydrated } from '@/lib/use-hydrated';

/** Adds or removes a listing from the comparison (kept on this device). */
export function CompareButton({ id, title, variant = 'card' }: { id: string; title: string; variant?: 'card' | 'inline' }) {
  const { dict, fmt } = useI18n();
  const t = dict.ux.compare;
  const { ids, toggle } = useCompare();
  const [full, setFull] = useState(false);
  const hydrated = useHydrated();
  const on = ids.includes(id);
  const click = () => setFull(toggle(id) === 'full');
  const Icon = on ? FiCheck : FiPlus;
  return (
    <span className="relative z-10 inline-flex flex-col items-start">
      <button
        type="button"
        onClick={click}
        disabled={!hydrated}
        aria-pressed={on}
        aria-label={fmt(on ? t.removeAria : t.addAria, { title })}
        className={
          variant === 'inline'
            ? 'btn-secondary'
            : `inline-flex min-h-[44px] items-center gap-1.5 rounded-lg pe-2 text-sm font-medium disabled:opacity-60 ${on ? 'text-brand-600 dark:text-brand-300' : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50'}`
        }
      >
        <Icon className="h-4 w-4" aria-hidden />
        {on ? t.added : t.add}
      </button>
      {full && <span role="status" className="text-xs text-danger-600 dark:text-danger-300">{fmt(t.full, { n: COMPARE_MAX })}</span>}
    </span>
  );
}

/** Small bar while listings are picked; hidden where the bottom of the screen is used for contact actions. */
export function CompareBar() {
  const { dict } = useI18n();
  const t = dict.ux.compare;
  const { ids, clear } = useCompare();
  const pathname = usePathname() || '/';
  const hidden = !ids.length || /^\/(compare|property|listings|l|admin|messages)(\/|$)/.test(pathname);
  if (hidden) return null;
  return (
    <div
      className="fixed inset-x-3 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.5rem)] z-30 mx-auto flex max-w-md items-center gap-2 rounded-xl border border-slate-300 bg-white p-2 ps-4 shadow-pop dark:border-slate-700 dark:bg-slate-900 md:bottom-4"
      role="region"
      aria-label={t.title}
    >
      <FiColumns className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden />
      <span className="num min-w-0 flex-1 truncate text-sm">{plural(dict.meta.locale, ids.length, t.bar)}</span>
      <button type="button" className="btn-ghost !min-h-[44px] !px-3 text-sm" onClick={clear}>{t.clear}</button>
      <Link href="/compare/" className="btn-primary !min-h-[44px] !px-4 text-sm">{t.open}</Link>
    </div>
  );
}
