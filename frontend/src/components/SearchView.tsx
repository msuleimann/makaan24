'use client';

/* The search page (filters, results, map, saving). Rendered by app/search/page.tsx (static app) and
   app/search/page.web.tsx (web server, with the first results already loaded). */

import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiBookmark, FiList, FiMap, FiShare2, FiSliders, FiX } from 'react-icons/fi';
import Dialog from '@/components/Dialog';
import PropertyCard, { PropertyCardSkeleton } from '@/components/PropertyCard';
import SearchFilters from '@/components/SearchFilters';
import { Alert, EmptyState, ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { useDataSaver } from '@/lib/data-saver';
import { savedMarket, useMarket } from '@/lib/market';
import { plural } from '@/lib/plural';
import { fromParams, hasPrice, impliedCurrency, toApi, toQueryString, type Filters, type RemovedField } from '@/lib/search-state';
import { SORT_OPTIONS, type Paginated, type Property } from '@/lib/types';

// The map (Leaflet + tiles) loads only when someone opens it.
const ResultsMap = dynamic(() => import('@/components/ResultsMap'), { ssr: false, loading: () => <div className="h-[52dvh] min-h-[280px] animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 lg:h-[440px]" /> });

/** Results per URL, kept for this tab so "back" from a listing shows the same list at the same scroll position. */
const cache = new Map<string, Paginated<Property>>();
/**
 * Results request started when this page's code loads, before React has hydrated: on slow phones that
 * saves several hundred ms before the first photo. The effect below picks it up (same key: the URL query).
 */
const early = new Map<string, Promise<Paginated<Property>>>();
if (typeof window !== 'undefined' && window.location.pathname.startsWith('/search') && !document.getElementById('m24-ssr-results')) {
  const q = window.location.search.replace(/^\?/, '');
  const f = fromParams(new URLSearchParams(q));
  // Without country/place in the link a saved market redirects first; nothing to prefetch then.
  const redirects = !f.country && !f.place && savedMarket() !== 'ALL';
  if (!cache.has(q) && !redirects) {
    const p = api.listProperties(toApi(fromParams(new URLSearchParams(q))));
    p.catch(() => {}); // handled where it is used; unused (e.g. after a redirect) it must not raise
    early.set(q, p);
  }
}
const SCROLL_KEY = 'makaan24.searchScroll';

function SearchView({ initial }: { initial: InitialResults }) {
  const { dict, fmt, locale } = useI18n();
  const t = dict.ux;
  const { user } = useAuth();
  const { market, ready } = useMarket();
  const router = useRouter();
  const params = useSearchParams();
  const query = params.toString();
  const applied = useMemo(() => fromParams(new URLSearchParams(query)), [query]);
  // Results the server already rendered for exactly these filters (no request, no skeleton on first paint).
  const fromServer = initial && initial.key === toQueryString(applied) ? initial.result : undefined;
  const [result, setResult] = useState<Paginated<Property> | null>(() => cache.get(query) ?? fromServer ?? null);
  const [error, setError] = useState<unknown>(null);
  const [sheet, setSheet] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const restored = useRef(false);
  const { saver } = useDataSaver();
  // The map is a view, not a filter: kept in the URL (back button) but not in shared or saved searches.
  const showMap = params.get('view') === 'map';

  // Without explicit country/place in the link, the saved market preference applies (and becomes part of the link).
  useEffect(() => {
    if (!applied.country && !applied.place && market !== 'ALL' && !params.has('country')) {
      router.replace(`/search/?${toQueryString({ ...applied, country: market })}`, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [market]);

  // Until the saved market is known (or while it is about to redirect to it), loading would be wasted.
  const redirectPending = !applied.country && !applied.place && market !== 'ALL' && !params.has('country');
  useEffect(() => {
    if (!ready || redirectPending) return;
    if (fromServer && !cache.has(query)) {
      cache.set(query, fromServer);
      setResult(fromServer);
      return;
    }
    let live = true;
    setError(null);
    const cached = cache.get(query);
    if (cached) setResult(cached);
    else setResult(null);
    const pending = early.get(query);
    early.delete(query);
    (pending ?? api.listProperties(toApi(applied)))
      .then((r) => {
        if (!live) return;
        cache.set(query, r);
        setResult(r);
      })
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, applied, reload, ready, redirectPending]);

  // Restore the scroll position once when coming back to the same search (saved when a result is opened).
  useEffect(() => {
    if (!result || restored.current) return;
    restored.current = true;
    try {
      const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? 'null') as { q: string; y: number } | null;
      if (!saved || saved.q !== query) return;
      sessionStorage.removeItem(SCROLL_KEY);
      // The router may scroll to the top after rendering; apply again shortly after.
      const apply = () => window.scrollTo({ top: saved.y, behavior: 'instant' as ScrollBehavior });
      requestAnimationFrame(apply);
      setTimeout(apply, 60);
      setTimeout(apply, 250);
    } catch {
      /* ignore */
    }
  }, [result, query]);

  const rememberScroll = () => {
    try {
      sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ q: query, y: window.scrollY }));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!applied.place) return setPlaceName(null);
    api.place(applied.place, locale).then((p) => setPlaceName(p.name)).catch(() => setPlaceName(null));
  }, [applied.place, locale]);

  const go = useCallback(
    (f: Filters, view: boolean = showMap, replace = false) => {
      const qs = [toQueryString(f), view ? 'view=map' : ''].filter(Boolean).join('&');
      const url = `/search/${qs ? `?${qs}` : ''}`;
      if (replace) router.replace(url, { scroll: false });
      else router.push(url);
    },
    [router, showMap],
  );

  const apply = (f: Filters, removedFields: RemovedField[]) => {
    let removed = removedFields;
    setSheet(false);
    restored.current = true;
    // A different place makes the old map area meaningless.
    if (f.bbox && f.place && f.place !== applied.place) {
      delete f.bbox;
      removed = [...removed, 'bbox'];
    }
    setNotice(removed.length ? fmt(t.filters.countryChanged, { country: f.country ? t.market[f.country as 'SY'] : t.market.all, fields: removed.map((r) => t.filters.removed[r]).join(locale === 'ar' ? '، ' : ', ') }) : null);
    go({ ...f, page: undefined });
    window.scrollTo({ top: 0 });
  };

  const remove = (keys: (keyof Filters)[]) => {
    const next = { ...applied };
    for (const k of keys) delete next[k];
    go({ ...next, page: undefined });
  };

  const share = async () => {
    const url = `${window.location.origin}/search/?${toQueryString({ ...applied, page: undefined })}`;
    try {
      if (navigator.share) return await navigator.share({ url, title: dict.search.title });
      await navigator.clipboard.writeText(url);
      setNotice(t.results.linkCopied);
    } catch {
      /* cancelled */
    }
  };

  const page = Number(applied.page) || 1;
  const nf = dict.meta.locale;
  const currency = hasPrice(applied) ? applied.currency || impliedCurrency(applied.country) : undefined;
  const chips: { key: string; label: string; keys: (keyof Filters)[] }[] = [
    applied.purpose ? { key: 'purpose', label: applied.purpose === 'SALE' ? t.filters.buy : t.filters.rent, keys: ['purpose'] } : null,
    applied.country && !applied.place ? { key: 'country', label: t.market[applied.country as 'SY'] ?? applied.country, keys: ['country', 'postalCode'] } : null,
    applied.place ? { key: 'place', label: placeName ?? '…', keys: ['place'] } : null,
    applied.q ? { key: 'q', label: `“${applied.q}”`, keys: ['q'] } : null,
    applied.type ? { key: 'type', label: dict.types[applied.type as 'HOUSE'], keys: ['type'] } : null,
    applied.minPrice || applied.maxPrice ? { key: 'price', label: `${applied.minPrice ? formatNumber(Number(applied.minPrice), nf) : '0'}–${applied.maxPrice ? formatNumber(Number(applied.maxPrice), nf) : '∞'} ${currency ?? ''}`, keys: ['minPrice', 'maxPrice'] } : null,
    applied.rooms ? { key: 'rooms', label: `${plural(nf, Number(applied.rooms), t.card.rooms)}+`, keys: ['rooms'] } : null,
    applied.minArea || applied.maxArea ? { key: 'area', label: `${applied.minArea ?? 0}–${applied.maxArea ?? '∞'} m²`, keys: ['minArea', 'maxArea'] } : null,
    applied.postalCode ? { key: 'plz', label: applied.postalCode, keys: ['postalCode'] } : null,
    applied.bbox ? { key: 'bbox', label: t.map.area, keys: ['bbox'] } : null,
  ].filter(Boolean) as { key: string; label: string; keys: (keyof Filters)[] }[];
  const filterCount = chips.length;

  const filters = (prefix: string) => (
    <SearchFilters idPrefix={prefix} initial={applied} appliedTotal={result ? result.meta.total : null} onApply={apply} onReset={() => { setSheet(false); go({}); }} />
  );

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
        <aside className="hidden lg:block" aria-label={t.filters.title}>
          <div className="sticky top-[calc(var(--header-h)+1rem)] max-h-[calc(100vh-var(--header-h)-2rem)] overflow-y-auto bg-slate-50 pe-1 dark:bg-slate-950">
            {filters('fd')}
          </div>
        </aside>

        <section aria-labelledby="results-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 id="results-title" className="text-2xl">{placeName ?? dict.search.title}</h1>
              <p className="num mt-1 text-sm text-slate-600 dark:text-slate-400" role="status" aria-live="polite">
                {result ? plural(nf, result.meta.total, t.results.count, (n) => formatNumber(n, nf)) : dict.common.loading}
                {currency && <> · {fmt(t.results.inCurrency, { currency: dict.currencies[currency as 'EUR'] })}</>}
              </p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <button type="button" className="btn-secondary shrink-0 lg:hidden" onClick={() => setSheet(true)} aria-haspopup="dialog">
                <FiSliders className="h-4 w-4" aria-hidden />
                {t.filters.title}
                {filterCount > 0 && <span className="num rounded-full bg-brand-600 px-1.5 text-xs text-white dark:bg-brand-300 dark:text-slate-950">{filterCount}</span>}
              </button>
              <label className="sr-only" htmlFor="sort">{dict.search.sort}</label>
              <select
                id="sort"
                className="input min-w-0 flex-1 sm:!w-auto sm:flex-none"
                value={applied.sort || 'newest'}
                onChange={(e) => {
                  const next = { ...applied, sort: e.target.value, page: undefined };
                  if (hasPrice(next) && !next.currency && !impliedCurrency(next.country)) {
                    setSheet(true);
                    setNotice(t.filters.currencyNeeded);
                    return;
                  }
                  go(next);
                }}
              >
                {SORT_OPTIONS.map((s) => <option key={s} value={s}>{dict.search.sortOptions[s]}</option>)}
              </select>
              <button type="button" className="btn-ghost min-w-[44px] shrink-0 !px-3" onClick={() => go(applied, !showMap, true)} aria-pressed={showMap}>
                {showMap ? <FiList className="h-4 w-4" aria-hidden /> : <FiMap className="h-4 w-4" aria-hidden />}
                <span className="sr-only sm:not-sr-only">{showMap ? t.map.hide : t.map.show}</span>
              </button>
              <button type="button" className="btn-ghost min-w-[44px] shrink-0 !px-3" onClick={share}>
                <FiShare2 className="h-4 w-4" aria-hidden />
                <span className="sr-only xl:not-sr-only">{t.results.shareSearch}</span>
              </button>
              <button type="button" className="btn-ghost min-w-[44px] shrink-0 !px-3" onClick={() => (user ? setSaveOpen(true) : router.push(`/login/?next=${encodeURIComponent(`/search/?${query}`)}`))}>
                <FiBookmark className="h-4 w-4" aria-hidden />
                <span className="sr-only xl:not-sr-only">{t.results.saveSearch}</span>
              </button>
            </div>
          </div>

          {chips.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label={t.filters.title}>
              {chips.map((c) => (
                <li key={c.key}>
                  <button type="button" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 text-sm text-slate-800 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" onClick={() => remove(c.keys)} aria-label={fmt(t.results.removeFilter, { name: c.label })}>
                    <span className="num">{c.label}</span>
                    <FiX className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {notice && <div className="mt-4"><Alert kind="info">{notice}</Alert></div>}

          {showMap && (
            <div className="mt-4">
              {saver && <p className="mb-2 text-xs text-slate-600 dark:text-slate-400">{t.map.dataNote}</p>}
              <ResultsMap filters={applied} onSearchArea={(bbox) => { restored.current = true; go({ ...applied, bbox, page: undefined }); }} />
            </div>
          )}

          <div className="mt-6">
            {error ? (
              <ErrorState message={errorMessage(error, dict)} onRetry={() => setReload((n) => n + 1)} />
            ) : !result ? (
              <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <PropertyCardSkeleton key={i} />)}</div>
            ) : result.data.length === 0 ? (
              <EmptyState title={t.results.emptyTitle} text={t.results.emptyText} />
            ) : (
              <>
                <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3" onClickCapture={rememberScroll}>
                  {result.data.map((p, i) => <PropertyCard key={p.id} property={p} priority={i < 2} />)}
                </div>
                {result.meta.totalPages > 1 && (
                  <nav className="mt-10 flex items-center justify-center gap-3" aria-label="pagination">
                    <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => { go({ ...applied, page: String(page - 1) }); window.scrollTo({ top: 0 }); }}>
                      {dict.search.previous}
                    </button>
                    <span className="num text-sm text-slate-600 dark:text-slate-400">{fmt(dict.search.pageOf, { page, total: result.meta.totalPages })}</span>
                    <button type="button" className="btn-secondary" disabled={page >= result.meta.totalPages} onClick={() => { go({ ...applied, page: String(page + 1) }); window.scrollTo({ top: 0 }); }}>
                      {dict.search.next}
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t.filters.title} onKeyDown={(e) => e.key === 'Escape' && setSheet(false)}>
          <button type="button" className="absolute inset-0 bg-slate-950/40" aria-label={t.filters.close} onClick={() => setSheet(false)} tabIndex={-1} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-2xl bg-slate-50 dark:bg-slate-950" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h2 className="text-lg">{t.filters.title}</h2>
              <button type="button" className="btn-ghost !px-2" onClick={() => setSheet(false)} aria-label={t.filters.close} autoFocus>
                <FiX className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="overflow-y-auto px-4 pb-3 pt-4">{filters('fm')}</div>
          </div>
        </div>
      )}

      <SaveSearchDialog open={saveOpen} onClose={() => setSaveOpen(false)} filters={applied} defaultName={[placeName, applied.purpose && (applied.purpose === 'SALE' ? t.filters.buy : t.filters.rent)].filter(Boolean).join(' · ') || dict.search.title} onSaved={() => { setSaveOpen(false); setNotice(t.results.saved); }} />
    </div>
  );
}

function SaveSearchDialog({ open, onClose, filters, defaultName, onSaved }: { open: boolean; onClose: () => void; filters: Filters; defaultName: string; onSaved: () => void }) {
  const { dict } = useI18n();
  const t = dict.ux.results;
  const [name, setName] = useState(defaultName);
  const [alerts, setAlerts] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(defaultName); setError(null); } }, [open, defaultName]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { page: _p, limit: _l, ...rest } = toApi(filters);
      await api.saveSearch(name.trim().slice(0, 80) || defaultName, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && v !== 'newest')), alerts);
      onSaved();
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onClose={onClose} title={t.saveTitle}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div>
          <label className="label" htmlFor="ss-name">{t.saveName}</label>
          <input id="ss-name" className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} dir="auto" required />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-5 w-5 rounded border-slate-300 text-brand-600" checked={alerts} onChange={(e) => setAlerts(e.target.checked)} />
          <span>{t.saveAlerts}</span>
        </label>
        <button type="submit" className="btn-primary w-full" disabled={busy}>{t.saveButton}</button>
      </form>
    </Dialog>
  );
}

/** First results page loaded by the web server (web build only); `key` is the normalised filter query. */
export type InitialResults = { key: string; result: Paginated<Property> } | null;

export default function SearchPage({ initial = null }: { initial?: InitialResults }) {
  return (
    <Suspense fallback={<PageLoader />}>
      <SearchView initial={initial} />
    </Suspense>
  );
}
