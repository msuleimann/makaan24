'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { sized, useDataSaver } from '@/lib/data-saver';
import { formatNumber, formatPrice } from '@/lib/format';
import { shortLocation } from '@/lib/listing-text';
import { listingHref } from '@/lib/platform';
import { plural } from '@/lib/plural';
import type { Property } from '@/lib/types';
import { CompareButton } from './Compare';
import SaveButton from './SaveButton';

/**
 * Result card: large photo, price first, short location, one line of key facts.
 * The whole card is one link (stretched); the save button sits above it as its own control.
 */
export default function PropertyCard({ property: p, priority = false }: { property: Property; priority?: boolean }) {
  const { dict, fmt, locale } = useI18n();
  const nf = dict.meta.locale;
  const [broken, setBroken] = useState(false);
  const { saver } = useDataSaver();
  const cover = broken ? undefined : p.images[0];
  const rent = p.purpose === 'RENT';
  const facts = [
    p.rooms ? plural(nf, p.rooms, dict.ux.card.rooms, (n) => formatNumber(n, nf)) : null,
    p.area ? fmt(dict.ux.card.area, { n: formatNumber(p.area, nf) }) : null,
    dict.types[p.type],
  ].filter(Boolean) as string[];

  return (
    <article className="group relative flex flex-col">
      <div className="arch-soft relative aspect-[4/3] overflow-hidden rounded-b-xl bg-slate-200 dark:bg-slate-800">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={sized(cover.url, 480)}
            // Cards are at most ~420 px wide; the 960 copy covers 2× screens. Data saver: 480 only.
            srcSet={saver ? undefined : `${sized(cover.url, 480)} 480w, ${sized(cover.url, 960)} 960w`}
            sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw"
            alt=""
            width={cover.width ?? 1200}
            height={cover.height ?? 800}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none"
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-slate-600 dark:text-slate-400">{dict.ux.card.noPhoto}</div>
        )}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {p.featured && <span className="rounded-md bg-slate-900/85 px-2 py-1 text-xs font-medium text-white">{dict.ux.results.sponsored}</span>}
            {p.isDemo && <span className="rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-slate-900">{dict.ux.results.demo}</span>}
          </div>
          <div className="relative z-10">
            <SaveButton id={p.id} title={p.title} />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3">
        <p className="num text-xl font-semibold text-slate-900 dark:text-slate-50">
          {formatPrice(p.price, p.currency, nf)}
          {rent && <span className="ms-1.5 text-sm font-normal text-slate-600 dark:text-slate-400">{dict.ux.card.perMonth}</span>}
        </p>
        {rent && p.totalRent && p.totalRent !== p.price && (
          <p className="num -mt-0.5 text-sm text-slate-600 dark:text-slate-400">{fmt(dict.ux.card.totalRent, { amount: formatPrice(p.totalRent, p.currency, nf) })}</p>
        )}
        <h3 className="line-clamp-1 text-base font-medium text-slate-900 dark:text-slate-100" dir="auto">
          <Link href={listingHref(p.id)} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500">
            {p.title}
          </Link>
        </h3>
        <p className="truncate text-sm text-slate-600 dark:text-slate-400">{shortLocation(p, locale)}</p>
        <p className="num flex flex-wrap gap-x-3 text-sm text-slate-700 dark:text-slate-300">
          {facts.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </p>
        <span className="sr-only">{dict.purposes[p.purpose]}</span>
        <div className="-ms-0.5 mt-auto pt-1">
          <CompareButton id={p.id} title={p.title} />
        </div>
      </div>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="arch-soft aspect-[4/3] animate-pulse rounded-b-xl bg-slate-200 dark:bg-slate-800" />
      <div className="space-y-2 pt-3">
        <div className="h-6 w-2/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}
