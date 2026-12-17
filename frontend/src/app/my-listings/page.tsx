'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FiEdit2, FiExternalLink, FiPlus, FiTrash2 } from 'react-icons/fi';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, ErrorState, PageLoader, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/format';
import type { Property, PropertyStatus } from '@/lib/types';

function MyListings() {
  const { dict } = useI18n();
  const [items, setItems] = useState<Property[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.myProperties().then(setItems).catch(setError);
  }, []);
  useEffect(load, [load]);

  const setStatus = async (p: Property, status: PropertyStatus) => {
    setBusy(p.id);
    try {
      const updated = await api.updateProperty(p.id, { status });
      setItems((list) => list?.map((x) => (x.id === p.id ? updated : x)) ?? null);
    } catch (err) {
      setNotice(errorMessage(err, dict));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (p: Property) => {
    if (!window.confirm(dict.mine.confirmDelete)) return;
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
        <Link href="/listings/new/" className="btn-primary"><FiPlus className="h-4 w-4" />{dict.nav.add}</Link>
      </div>
      {notice && <div className="mb-4"><Alert kind="info">{notice}</Alert></div>}
      {items.length === 0 ? (
        <EmptyState title={dict.mine.empty} action={{ href: '/listings/new/', label: dict.mine.emptyCta }} />
      ) : (
        <ul className="space-y-4">
          {items.map((p) => (
            <li key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row">
              <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 sm:w-44">
                {p.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.images[0].url} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                    {dict.statuses[p.status]}
                  </span>
                  <span className="chip">{dict.purposes[p.purpose]}</span>
                </div>
                <h2 className="truncate font-semibold" dir="auto">{p.title}</h2>
                <p className="text-sm font-bold text-brand-700 dark:text-brand-400">{formatPrice(p.price, p.currency, dict.meta.locale)}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <Link href={`/property/?id=${p.id}`} className="btn-ghost !min-h-[36px] !px-3 !py-1.5"><FiExternalLink className="h-4 w-4" />{dict.mine.view}</Link>
                  <Link href={`/listings/edit/?id=${p.id}`} className="btn-secondary !min-h-[36px] !px-3 !py-1.5"><FiEdit2 className="h-4 w-4" />{dict.common.edit}</Link>
                  {p.status === 'AVAILABLE' ? (
                    <button type="button" disabled={busy === p.id} onClick={() => setStatus(p, p.purpose === 'RENT' ? 'RENTED' : 'SOLD')} className="btn-secondary !min-h-[36px] !px-3 !py-1.5">
                      {p.purpose === 'RENT' ? dict.mine.markRented : dict.mine.markSold}
                    </button>
                  ) : (
                    <button type="button" disabled={busy === p.id} onClick={() => setStatus(p, 'AVAILABLE')} className="btn-secondary !min-h-[36px] !px-3 !py-1.5">
                      {dict.mine.markAvailable}
                    </button>
                  )}
                  <button type="button" disabled={busy === p.id} onClick={() => remove(p)} className="btn-ghost !min-h-[36px] !px-3 !py-1.5 text-red-600 dark:text-red-400">
                    {busy === p.id ? <Spinner className="h-4 w-4" /> : <FiTrash2 className="h-4 w-4" />}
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
