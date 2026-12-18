'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import CourtyardArt from '@/components/CourtyardArt';
import PlaceInput, { type PlaceValue } from '@/components/PlaceInput';
import PropertyCard, { PropertyCardSkeleton } from '@/components/PropertyCard';
import { ErrorState } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { countryOfPlace, savedMarket, useMarket } from '@/lib/market';
import { toQueryString } from '@/lib/search-state';
import type { Names, Paginated, Property, Purpose } from '@/lib/types';

export type City = { key: string; countryCode: 'SY' | 'DE'; names?: Names; count: number };

/** Data requests started as soon as this page's code loads (before hydration), for the saved market. */
let early: { country: string | undefined; latest: Promise<Paginated<Property>>; stats: ReturnType<typeof api.stats> } | null = null;
if (typeof window !== 'undefined' && window.location.pathname === '/' && !document.getElementById('m24-ssr-home')) {
  const m = savedMarket();
  const country = m === 'ALL' ? undefined : m;
  early = { country, latest: api.listProperties({ limit: 6, sort: 'newest', countryCode: country }), stats: api.stats() };
  early.latest.catch(() => {});
  early.stats.catch(() => {});
}

/** Latest listings and cities loaded by the web server (web build only), for the market in the cookie. */
export type HomeInitial = { country: string | undefined; latest: Property[]; cities: City[] } | null;

export default function HomePage({ initial = null }: { initial?: HomeInitial }) {
  const { dict, locale } = useI18n();
  const t = dict.ux;
  const router = useRouter();
  const { market, ready } = useMarket();
  const [purpose, setPurpose] = useState<Purpose>('SALE');
  const [place, setPlace] = useState<PlaceValue>({});
  const [latest, setLatest] = useState<Property[] | null>(initial?.latest ?? null);
  const [cities, setCities] = useState<City[]>(initial?.cities ?? []);
  const usedInitial = useRef(false);
  const [error, setError] = useState<unknown>(null);
  const country = market === 'ALL' ? undefined : market;

  const load = useCallback(() => {
    if (!ready) return; // wait for the saved market: one request instead of "all" first and the market after
    if (initial && !usedInitial.current && initial.country === country) {
      usedInitial.current = true; // the server already sent exactly this
      return;
    }
    usedInitial.current = true;
    setError(null);
    setLatest(null);
    const pre = early && early.country === country ? early : null;
    early = null;
    (pre?.latest ?? api.listProperties({ limit: 6, sort: 'newest', countryCode: country })).then((r) => setLatest(r.data)).catch(setError);
    (pre?.stats ?? api.stats()).then((s) => setCities(s.cities)).catch(() => setCities([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, ready]);

  useEffect(load, [load]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const c = countryOfPlace(place.place) ?? country;
    router.push(`/search/?${toQueryString({ purpose, place: place.place, q: place.q, country: c })}`);
  };

  const shownCities = cities.filter((c) => !country || c.countryCode === country).slice(0, 8);
  const nf = dict.meta.locale;

  return (
    <>
      <section className="container-page grid items-center gap-10 pb-10 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-16 lg:pt-14">
        <div className="min-w-0 max-w-xl">
          <h1 className="text-3xl sm:text-4xl">{t.home.title}</h1>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400 sm:text-lg">{t.home.lead}</p>

          <form onSubmit={onSearch} className="mt-6 space-y-4" role="search">
            <div className="segmented w-full sm:w-auto" role="group" aria-label={t.filters.purpose}>
              {(['SALE', 'RENT'] as Purpose[]).map((p) => (
                <button key={p} type="button" aria-pressed={purpose === p} onClick={() => setPurpose(p)}>
                  {p === 'SALE' ? t.filters.buy : t.filters.rent}
                </button>
              ))}
            </div>
            <PlaceInput
              id="home-place"
              label={t.place.label}
              placeholder={country === 'DE' ? t.place.placeholderDE : t.place.placeholder}
              country={country}
              value={place}
              onChange={setPlace}
            />
            <button type="submit" className="btn-primary w-full sm:w-auto sm:min-w-[10rem]">
              {dict.home.searchButton}
            </button>
          </form>

          {/* One scrollable row with a fixed height, reserved while loading, so nothing below moves. */}
          <nav className="mt-8 h-[4.75rem]" aria-labelledby="home-cities">
            {shownCities.length > 0 && (
              <>
                <h2 id="home-cities" className="text-sm font-medium text-slate-600 dark:text-slate-400">{t.home.cities}</h2>
                <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  {shownCities.map((c) => (
                    <li key={c.key} className="shrink-0">
                      <Link
                        href={`/search/?${toQueryString({ place: c.key, country: c.countryCode })}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-300 bg-white px-3.5 text-sm text-slate-900 hover:border-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-brand-300"
                      >
                        <span>{c.names?.[locale] ?? c.key}</span>
                        <span className="num text-slate-500 dark:text-slate-400">{formatNumber(c.count, nf)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </nav>
        </div>
        <CourtyardArt className="hidden h-auto w-full max-w-[380px] justify-self-end lg:block" />
      </section>

      <section className="container-page pb-6" aria-labelledby="latest">
        <div className="mb-5 flex items-end justify-between gap-4 border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 id="latest" className="text-xl">{t.home.latest}</h2>
          <Link href={`/search/?${toQueryString({ country })}`} className="link inline-flex min-h-[44px] items-center text-sm">{t.home.allListings}</Link>
        </div>
        {error ? (
          <ErrorState message={errorMessage(error, dict)} onRetry={load} />
        ) : !latest ? (
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <PropertyCardSkeleton key={i} />)}</div>
        ) : latest.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700">
            <h3 className="text-lg">{t.home.emptyTitle}</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">{t.home.emptyText}</p>
            <Link href="/listings/new/" className="btn-primary mt-5">{t.home.emptyAction}</Link>
          </div>
        ) : (
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((p, i) => <PropertyCard key={p.id} property={p} priority={i === 0} />)}
          </div>
        )}
      </section>

      <section className="container-page pb-4 pt-10" aria-labelledby="home-cta">
        <div className="flex flex-col items-start gap-4 border-t border-slate-200 pt-8 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="home-cta" className="text-xl">{dict.home.ctaTitle}</h2>
            <p className="mt-1 max-w-xl text-slate-600 dark:text-slate-400">{dict.home.ctaText}</p>
          </div>
          <Link href="/listings/new/" className="btn-secondary">{dict.home.ctaButton}</Link>
        </div>
      </section>
    </>
  );
}
