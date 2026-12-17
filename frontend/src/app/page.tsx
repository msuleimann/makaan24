'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiGlobe, FiPhoneCall, FiSearch, FiTag } from 'react-icons/fi';
import PropertyCard, { PropertyCardSkeleton } from '@/components/PropertyCard';
import { EmptyState, ErrorState } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Property, Purpose } from '@/lib/types';

export default function HomePage() {
  const { dict, dir, fmt } = useI18n();
  const router = useRouter();
  const [purpose, setPurpose] = useState<Purpose>('SALE');
  const [q, setQ] = useState('');
  const [latest, setLatest] = useState<Property[] | null>(null);
  const [cities, setCities] = useState<{ city: string; count: number }[]>([]);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    setLatest(null);
    api
      .listProperties({ limit: 8, sort: 'newest' })
      .then((r) => setLatest(r.data))
      .catch(setError);
    api
      .stats()
      .then((s) => setCities(s.cities))
      .catch(() => setCities([]));
  }, []);

  useEffect(load, [load]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ purpose });
    if (q.trim()) params.set('q', q.trim());
    router.push(`/search/?${params}`);
  };

  const Arrow = dir === 'rtl' ? FiArrowLeft : FiArrowRight;

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-800 text-white">
        <div className="absolute inset-0 opacity-10 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" aria-hidden />
        <div className="container-page relative py-14 sm:py-20">
          <h1 className="max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">{dict.home.heroTitle}</h1>
          <p className="mt-4 max-w-xl text-base text-brand-100 sm:text-lg">{dict.home.heroSubtitle}</p>

          <form onSubmit={onSearch} className="mt-8 max-w-2xl rounded-2xl bg-white p-2 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white">
            <div className="flex gap-1 p-1" role="tablist">
              {(['SALE', 'RENT'] as Purpose[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={purpose === p}
                  onClick={() => setPurpose(p)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    purpose === p ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {p === 'SALE' ? dict.home.buy : dict.home.rent}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 p-1 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">{dict.home.searchPlaceholder}</span>
                <FiSearch className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={dict.home.searchPlaceholder}
                  className="input !border-slate-200 ps-10 !text-base dark:!border-slate-700"
                  enterKeyHint="search"
                />
              </label>
              <button type="submit" className="btn-primary px-6">
                {dict.home.searchButton}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="container-page mt-12">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold">{dict.home.latest}</h2>
          <Link href="/search/" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400">
            {dict.common.seeAll} <Arrow className="h-4 w-4" />
          </Link>
        </div>
        {error ? (
          <ErrorState message={errorMessage(error, dict)} onRetry={load} />
        ) : latest === null ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => <PropertyCardSkeleton key={i} />)}
          </div>
        ) : latest.length === 0 ? (
          <EmptyState title={dict.home.emptyTitle} text={dict.home.emptyText} action={{ href: '/listings/new/', label: dict.home.ctaButton }} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
        )}
      </section>

      {cities.length > 0 && (
        <section className="container-page mt-14">
          <h2 className="mb-5 text-2xl font-bold">{dict.home.popularCities}</h2>
          <div className="flex flex-wrap gap-3">
            {cities.map((c) => (
              <Link
                key={c.city}
                href={`/search/?city=${encodeURIComponent(c.city)}`}
                className="card flex items-center gap-3 px-4 py-3 transition hover:border-brand-300 hover:shadow-md"
              >
                <span className="font-semibold">{c.city}</span>
                <span className="text-sm text-slate-500">{fmt(dict.home.listingsIn, { count: c.count })}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container-page mt-14 grid gap-4 sm:grid-cols-3">
        {[
          { icon: FiTag, t: dict.home.why1Title, d: dict.home.why1Text },
          { icon: FiPhoneCall, t: dict.home.why2Title, d: dict.home.why2Text },
          { icon: FiGlobe, t: dict.home.why3Title, d: dict.home.why3Text },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="card p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="mt-3 font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{d}</p>
          </div>
        ))}
      </section>

      <section className="container-page mt-14">
        <div className="flex flex-col items-start gap-4 rounded-3xl bg-slate-900 p-8 text-white dark:bg-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <h2 className="text-2xl font-bold">{dict.home.ctaTitle}</h2>
            <p className="mt-2 max-w-xl text-slate-300">{dict.home.ctaText}</p>
          </div>
          <Link href="/listings/new/" className="btn bg-white text-slate-900 hover:bg-slate-100">
            {dict.home.ctaButton}
          </Link>
        </div>
      </section>
    </>
  );
}
