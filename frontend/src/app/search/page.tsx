'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import { FiFilter, FiX } from 'react-icons/fi';
import PropertyCard, { PropertyCardSkeleton } from '@/components/PropertyCard';
import { EmptyState, ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useAuth } from '@/lib/auth';
import { COUNTRIES, CURRENCIES, PROPERTY_TYPES, PURPOSES, SORT_OPTIONS, type Paginated, type Property, type SearchParams } from '@/lib/types';

const KEYS = ['q', 'purpose', 'type', 'countryCode', 'city', 'postalCode', 'currency', 'minPrice', 'maxPrice', 'rooms', 'bedrooms', 'sort', 'page'] as const;
type Filters = Partial<Record<(typeof KEYS)[number], string>>;

function toApi(f: Filters): SearchParams {
  const num = (v?: string) => (v && !Number.isNaN(Number(v)) ? Number(v) : undefined);
  return {
    q: f.q || undefined,
    purpose: (f.purpose as SearchParams['purpose']) || undefined,
    type: (f.type as SearchParams['type']) || undefined,
    city: f.city || undefined,
    countryCode: (f.countryCode as SearchParams['countryCode']) || undefined,
    postalCode: f.postalCode || undefined,
    rooms: num(f.rooms),
    currency: (f.currency as SearchParams['currency']) || undefined,
    minPrice: num(f.minPrice),
    maxPrice: num(f.maxPrice),
    bedrooms: num(f.bedrooms),
    sort: (f.sort as SearchParams['sort']) || 'newest',
    page: num(f.page) || 1,
    limit: 12,
  };
}

function SearchView() {
  const { dict, fmt } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<string | null>(null);
  const params = useSearchParams();
  const applied = useMemo<Filters>(() => Object.fromEntries(KEYS.map((k) => [k, params.get(k) || ''])), [params]);
  const [draft, setDraft] = useState<Filters>(applied);
  const [result, setResult] = useState<Paginated<Property> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => setDraft(applied), [applied]);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError(null);
    api
      .listProperties(toApi(applied))
      .then((r) => active && setResult(r))
      .catch((e) => active && setError(e));
    return () => {
      active = false;
    };
  }, [applied, reload]);

  const push = (f: Filters) => {
    // Prices in different currencies cannot be compared: a currency is required for price filters and sorting.
    if ((f.minPrice || f.maxPrice || f.sort === 'price_asc' || f.sort === 'price_desc') && !f.currency) f = { ...f, currency: 'EUR' };
    const q = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => v && q.set(k, v));
    router.push(`/search/${q.toString() ? `?${q}` : ''}`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowFilters(false);
    push({ ...draft, page: '' });
  };

  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const page = Number(applied.page) || 1;
  const activeCount = KEYS.filter((k) => !['sort', 'page', 'q'].includes(k) && applied[k]).length;

  const filters = (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label" htmlFor="f-q">{dict.search.keyword}</label>
        <input id="f-q" className="input" value={draft.q} onChange={set('q')} placeholder={dict.home.searchPlaceholder} />
      </div>
      <div>
        <span className="label">{dict.search.purpose}</span>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {['', ...PURPOSES].map((p) => (
            <button
              type="button"
              key={p || 'any'}
              onClick={() => setDraft((d) => ({ ...d, purpose: p }))}
              className={`rounded-lg py-2 text-sm font-medium ${draft.purpose === p ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-600 dark:text-slate-300'}`}
            >
              {p ? dict.purposes[p as keyof typeof dict.purposes] : dict.common.any}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="f-type">{dict.search.type}</label>
        <select id="f-type" className="input" value={draft.type} onChange={set('type')}>
          <option value="">{dict.common.any}</option>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{dict.types[t]}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-country">{dict.search2.country}</label>
        <select id="f-country" className="input" value={draft.countryCode} onChange={set('countryCode')}>
          <option value="">{dict.common.any}</option>
          {COUNTRIES.map((c) => <option key={c} value={c}>{dict.listing2.countries[c]}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <div>
          <label className="label" htmlFor="f-city">{dict.search.city}</label>
          <input id="f-city" className="input" value={draft.city} onChange={set('city')} dir="auto" />
        </div>
        <div>
          <label className="label" htmlFor="f-plz">{dict.search2.postalCode}</label>
          <input id="f-plz" className="input" value={draft.postalCode} onChange={set('postalCode')} maxLength={10} dir="ltr" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="f-cur">{dict.search.currency}</label>
        <p className="hint !mt-0 mb-1">{dict.search2.currencyRequired}</p>
        <select id="f-cur" className="input" value={draft.currency} onChange={set('currency')}>
          <option value="">{dict.common.any}</option>
          {CURRENCIES.map((c) => <option key={c} value={c}>{dict.currencies[c]}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="f-min">{dict.search.minPrice}</label>
          <input id="f-min" className="input" inputMode="numeric" type="number" min={0} value={draft.minPrice} onChange={set('minPrice')} />
        </div>
        <div>
          <label className="label" htmlFor="f-max">{dict.search.maxPrice}</label>
          <input id="f-max" className="input" inputMode="numeric" type="number" min={0} value={draft.maxPrice} onChange={set('maxPrice')} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="f-rooms">{dict.search2.rooms}</label>
        <select id="f-rooms" className="input" value={draft.rooms} onChange={set('rooms')}>
          <option value="">{dict.common.any}</option>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-bed">{dict.search.bedrooms}</label>
        <select id="f-bed" className="input" value={draft.bedrooms} onChange={set('bedrooms')}>
          <option value="">{dict.common.any}</option>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
        </select>
      </div>
      <div className="flex gap-2 pt-2">
        <button type="submit" className="btn-primary flex-1">{dict.search.apply}</button>
        <button type="button" className="btn-secondary" onClick={() => { setShowFilters(false); push({}); }}>
          {dict.search.reset}
        </button>
      </div>
    </form>
  );

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{dict.search.title}</h1>
          {result && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400" role="status">{fmt(dict.search.results, { count: result.meta.total })}</p>}
          <details className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            <summary className="cursor-pointer underline">{dict.search2.rankingInfo}</summary>
            <p className="mt-1 max-w-xl">{dict.search2.rankingText}</p>
          </details>
        </div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="sort">{dict.search.sort}</label>
          <select
            id="sort"
            className="input !w-auto"
            value={applied.sort || 'newest'}
            onChange={(e) => push({ ...applied, sort: e.target.value, page: '' })}
          >
            {SORT_OPTIONS.map((s) => <option key={s} value={s}>{dict.search.sortOptions[s]}</option>)}
          </select>
          <button
            type="button"
            className="btn-secondary"
            onClick={async () => {
              if (!user) return router.push(`/login/?next=${encodeURIComponent('/search/?' + params.toString())}`);
              const name = window.prompt(dict.searches.name, [applied.city, applied.q].filter(Boolean).join(' ') || dict.search.title);
              if (!name) return;
              const { page: _p, ...rest } = toApi(applied);
              await api.saveSearch(name.slice(0, 80), Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)), true).then(() => setSaved(dict.searches.saved)).catch((e) => setSaved(errorMessage(e, dict)));
            }}
          >
            {dict.searches.save}
          </button>
          <button type="button" className="btn-secondary lg:hidden" onClick={() => setShowFilters(true)}>
            <FiFilter className="h-4 w-4" />
            {dict.search.filters}
            {activeCount > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs text-white">{activeCount}</span>}
          </button>
        </div>
      </div>

      {saved && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200" role="status">{saved}</p>}
      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <div className="card sticky top-24 p-5">{filters}</div>
        </aside>

        {showFilters && (
          <div className="fixed inset-0 z-50 flex items-end bg-black/40 lg:hidden" onClick={() => setShowFilters(false)}>
            <div
              className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 dark:bg-slate-900"
              style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={dict.search.filters}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">{dict.search.filters}</h2>
                <button type="button" className="btn-ghost !px-2" onClick={() => setShowFilters(false)} aria-label={dict.common.close}>
                  <FiX className="h-5 w-5" />
                </button>
              </div>
              {filters}
            </div>
          </div>
        )}

        <section>
          {error ? (
            <ErrorState message={errorMessage(error, dict)} onRetry={() => setReload((n) => n + 1)} />
          ) : !result ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => <PropertyCardSkeleton key={i} />)}
            </div>
          ) : result.data.length === 0 ? (
            <EmptyState title={dict.search.noResults} text={dict.search.noResultsHint} />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {result.data.map((p) => <PropertyCard key={p.id} property={p} />)}
              </div>
              {result.meta.totalPages > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-3" aria-label="pagination">
                  <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => push({ ...applied, page: String(page - 1) })}>
                    {dict.search.previous}
                  </button>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    {fmt(dict.search.pageOf, { page, total: result.meta.totalPages })}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={page >= result.meta.totalPages}
                    onClick={() => push({ ...applied, page: String(page + 1) })}
                  >
                    {dict.search.next}
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SearchView />
    </Suspense>
  );
}
