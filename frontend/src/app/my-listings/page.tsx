'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FiEdit2, FiExternalLink, FiPlus, FiTrash2 } from 'react-icons/fi';
import AdvertiserStats from '@/components/AdvertiserStats';
import ListingActions from '@/components/ListingActions';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, ErrorState, PageLoader, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { sized } from '@/lib/data-saver';
import { errorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/format';
import { listingHref } from '@/lib/platform';
import type { Property } from '@/lib/types';

const STATUS_STYLE: Record<string, string> = {
  PUBLISHED: 'bg-success-50 text-success-600 dark:bg-slate-900 dark:text-success-300',
  PENDING_REVIEW: 'bg-warning-50 text-warning-600 dark:bg-slate-900 dark:text-warning-300',
  REJECTED: 'bg-danger-50 text-danger-600 dark:bg-slate-900 dark:text-danger-300',
};

function MyListings() {
  const { dict, fmt } = useI18n();
  const [items, setItems] = useState<Property[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.myProperties().then(setItems).catch(setError);
  }, []);
  useEffect(load, [load]);

  const remove = async (p: Property) => {
    if (busy || !window.confirm(dict.mine.confirmDelete)) return;
    setBusy(p.id);
    try {
      await api.deleteProperty(p.id);
      setItems((list) => list?.filter((x) => x.id !== p.id) ?? null);
      setNotice(dict.mine.deleted);
    } catch (err) {
      setNotice(errorMessage(err, dict));
    } finally {
      setBusy(null);
    }
  };

  if (error) return <div className="container-page py-10"><ErrorState message={errorMessage(error, dict)} onRetry={load} /></div>;
  if (!items) return <PageLoader />;

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.mine.title}</h1>
        <Link href="/listings/new/" className="btn-primary"><FiPlus className="h-4 w-4" aria-hidden />{dict.nav.add}</Link>
      </div>
      {notice && <div className="mb-4"><Alert kind="info">{notice}</Alert></div>}
      {items.length > 0 && <AdvertiserStats />}
      {items.length === 0 ? (
        <EmptyState title={dict.mine.empty} action={{ href: '/listings/new/', label: dict.mine.emptyCta }} />
      ) : (
        <ul className="space-y-4">
          {items.map((p) => (
            <li key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row">
              <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 sm:w-44">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.images[0] && <img src={sized(p.images[0].url, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[p.status] ?? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'}`}>{dict.statuses[p.status]}</span>
                  <span className="chip">{dict.purposes[p.purpose]}</span>
                  {p.stats && <span className="text-xs text-slate-600 dark:text-slate-400">{fmt(dict.listing2.views, { count: p.stats.views30d })} · {fmt(dict.listing2.favorites, { count: p.stats.favorites })}</span>}
                </div>
                <h2 className="truncate font-semibold" dir="auto">{p.title}</h2>
                <p className="text-sm font-bold text-brand-800 dark:text-brand-300">{formatPrice(p.price, p.currency, dict.meta.locale)}</p>
                <ListingActions property={p} compact onChange={(u) => setItems((list) => list?.map((x) => (x.id === u.id ? u : x)) ?? null)} />
                <div className="flex flex-wrap gap-2">
                  <Link href={listingHref(p.id)} className="btn-ghost !min-h-[44px] !px-3 !py-1.5"><FiExternalLink className="h-4 w-4" aria-hidden />{dict.mine.view}</Link>
                  <Link href={`/listings/edit/?id=${p.id}`} className="btn-secondary !min-h-[44px] !px-3 !py-1.5"><FiEdit2 className="h-4 w-4" aria-hidden />{dict.common.edit}</Link>
                  <button type="button" disabled={busy === p.id} onClick={() => remove(p)} className="btn-ghost !min-h-[44px] !px-3 !py-1.5 text-danger-600 dark:text-danger-300">
                    {busy === p.id ? <Spinner className="h-4 w-4" /> : <FiTrash2 className="h-4 w-4" aria-hidden />}
                    {dict.common.delete}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function MyListingsPage() {
  return (
    <RequireAuth>
      <MyListings />
    </RequireAuth>
  );
}
