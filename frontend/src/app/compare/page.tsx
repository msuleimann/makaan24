'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { Alert, EmptyState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useCompare } from '@/lib/compare';
import { sized } from '@/lib/data-saver';
import { formatDate, formatNumber, formatPrice } from '@/lib/format';
import { shortLocation } from '@/lib/listing-text';
import { listingHref } from '@/lib/platform';
import type { Property } from '@/lib/types';

type Slot = { id: string; property: Property | null };

/**
 * Side-by-side comparison of up to 3 listings. Values are shown as published, each in its own
 * currency; nothing is converted, ranked or marked "best" across currencies.
 */
export default function ComparePage() {
  const { dict, fmt, locale } = useI18n();
  const t = dict.ux.compare;
  const nf = dict.meta.locale;
  const { ids, remove } = useCompare();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const key = ids.join(',');

  useEffect(() => {
    let live = true;
    Promise.all(
      ids.map((id) =>
        // A listing that was taken down (or cannot be loaded) keeps its column with a short note.
        api.getProperty(id).then(
          (property) => ({ id, property }),
          () => ({ id, property: null }),
        ),
      ),
    ).then((r) => live && setSlots(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!ids.length) {
    return (
      <div className="container-page py-10">
        <h1 className="mb-6 text-2xl sm:text-3xl">{t.title}</h1>
        <EmptyState title={t.empty} text={t.emptyText} action={{ href: '/search/', label: dict.nav.search }} />
      </div>
    );
  }
  if (!slots) return <PageLoader />;

  const currencies = new Set(slots.flatMap((s) => (s.property ? [s.property.currency] : [])));
  const v = (p: Property, row: keyof typeof t.rows): ReactNode => {
    switch (row) {
      case 'price':
        return <>{formatPrice(p.price, p.currency, nf)}{p.purpose === 'RENT' && <span className="ms-1 text-slate-600 dark:text-slate-400">{dict.ux.card.perMonth}</span>}</>;
      case 'pricePerSqm':
        return p.pricePerSqm ? formatPrice(p.pricePerSqm, p.currency, nf) : '—';
      case 'totalRent':
        return p.purpose === 'RENT' && p.totalRent ? formatPrice(p.totalRent, p.currency, nf) : '—';
      case 'area':
        return fmt(dict.ux.card.area, { n: formatNumber(p.area, nf) });
      case 'rooms':
        return p.rooms ? formatNumber(p.rooms, nf) : '—';
      case 'bedrooms':
        return formatNumber(p.bedrooms, nf);
      case 'bathrooms':
        return formatNumber(p.bathrooms, nf);
      case 'type':
        return dict.types[p.type];
      case 'location':
        return shortLocation(p, locale);
      case 'year':
        return p.constructionYear ? String(p.constructionYear) : '—';
      case 'energy':
        return p.energy?.class ?? '—';
      case 'advertiser':
        return p.advertiser.type === 'COMMERCIAL' ? `${p.advertiser.name} (${dict.ux.detail.commercialAdvertiser})` : dict.ux.detail.privateAdvertiser;
      case 'published':
        return p.publishedAt ? formatDate(p.publishedAt, nf) : '—';
    }
  };
  const rows = Object.keys(t.rows) as (keyof typeof t.rows)[];

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl sm:text-3xl">{t.title}</h1>
      {currencies.size > 1 && <div className="mt-4"><Alert kind="info">{t.currencyNote}</Alert></div>}
      <div className="mt-6 overflow-x-auto" role="region" aria-label={t.title} tabIndex={0}>
        <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth: `${9 + slots.length * 11}rem` }}>
          <caption className="sr-only">{t.title}</caption>
          <colgroup>
            <col className="w-36 sm:w-44" />
            {slots.map((s) => <col key={s.id} />)}
          </colgroup>
          <thead>
            <tr>
              <td />
              {slots.map(({ id, property: p }) => (
                <th key={id} scope="col" className="px-3 pb-4 text-start align-top font-normal">
                  {p ? (
                    <div className="space-y-2">
                      <div className="arch-soft aspect-[4/3] overflow-hidden rounded-b-lg bg-slate-200 dark:bg-slate-800">
                        {p.images[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={sized(p.images[0].url, 480)} alt="" width={p.images[0].width ?? 480} height={p.images[0].height ?? 360} loading="lazy" className="h-full w-full object-cover" />
                        )}
                      </div>
                      <Link href={listingHref(p.id)} className="link line-clamp-2 font-medium" dir="auto">{p.title}</Link>
                      {p.isDemo && <span className="inline-block rounded-md bg-slate-200 px-2 py-0.5 text-xs dark:bg-slate-800">{dict.ux.results.demo}</span>}
                    </div>
                  ) : (
                    <p className="text-slate-600 dark:text-slate-400">{t.gone}</p>
                  )}
                  <button type="button" className="btn-ghost mt-2 !min-h-[44px] !px-2 text-sm" onClick={() => remove(id)} aria-label={fmt(t.removeAria, { title: p?.title ?? '' })}>
                    <FiX className="h-4 w-4" aria-hidden /> {t.remove}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row} className="border-t border-slate-200 dark:border-slate-800">
                <th scope="row" className="sticky start-0 bg-slate-50 py-3 pe-3 text-start font-medium text-slate-600 dark:bg-slate-950 dark:text-slate-400">{t.rows[row]}</th>
                {slots.map(({ id, property: p }) => (
                  <td key={id} className="num px-3 py-3 align-top">{p ? <bdi>{v(p, row)}</bdi> : '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
