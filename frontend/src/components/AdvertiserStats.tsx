'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import type { AdvertiserStats as Stats } from '@/lib/types';

/** Aggregated numbers for the advertiser's own listings: counts only, nobody is identified. */
export default function AdvertiserStats() {
  const { dict } = useI18n();
  const t = dict.ux.stats;
  const nf = dict.meta.locale;
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    api.myStats().then(setStats).catch(() => setStats(null));
  }, []);
  if (!stats) return null;

  // 30 days with gaps filled, oldest first.
  const byDay = new Map(stats.viewsDaily.map((d) => [d.day, d.views]));
  const start = new Date(stats.since);
  const days = Array.from({ length: 31 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { day: d, views: byDay.get(d) ?? 0 };
  }).filter((d) => d.day <= new Date().toISOString().slice(0, 10));
  const max = Math.max(1, ...days.map((d) => d.views));
  const items: [string, number][] = [
    [t.published, stats.listings.PUBLISHED ?? 0],
    [t.views, stats.views30d],
    [t.favorites, stats.favorites],
    [t.conversations, stats.conversations30d],
  ];

  return (
    <section aria-labelledby="stats-title" className="mb-8 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <h2 id="stats-title" className="text-lg">{t.title}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
            <dd className="num mt-0.5 text-2xl font-semibold">{formatNumber(value, nf)}</dd>
          </div>
        ))}
      </dl>
      <figure className="mt-4">
        <figcaption className="text-sm text-slate-600 dark:text-slate-400">{t.chart}</figcaption>
        {stats.views30d === 0 ? (
          <p className="mt-2 text-sm">{t.noViews}</p>
        ) : (
          <>
            <div className="mt-2 flex h-16 items-end gap-[2px]" aria-hidden dir="ltr">
              {days.map((d) => (
                <div key={d.day} className="flex-1 rounded-t-sm bg-brand-600 dark:bg-brand-300" style={{ height: `${Math.max(d.views ? 6 : 2, (d.views / max) * 100)}%`, opacity: d.views ? 1 : 0.25 }} title={`${d.day}: ${d.views}`} />
              ))}
            </div>
            <table className="sr-only">
              <caption>{t.chart}</caption>
              <tbody>
                {days.filter((d) => d.views).map((d) => <tr key={d.day}><th scope="row">{d.day}</th><td>{d.views}</td></tr>)}
              </tbody>
            </table>
          </>
        )}
      </figure>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">{t.note}</p>
    </section>
  );
}
