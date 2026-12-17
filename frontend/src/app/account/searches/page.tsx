'use client';

import { savedSearchQuery } from '@/lib/search-state';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import RequireAuth from '@/components/RequireAuth';
import { EmptyState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';

type S = Awaited<ReturnType<typeof api.savedSearches>>[number];

function Searches() {
  const { dict } = useI18n();
  const [items, setItems] = useState<S[] | null>(null);
  const load = useCallback(() => api.savedSearches().then(setItems).catch(() => setItems([])), []);
  useEffect(() => {
    load();
  }, [load]);
  if (!items) return <PageLoader />;
  return (
    <div className="container-page max-w-2xl py-8">
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{dict.searches.title}</h1>
      {items.length === 0 ? <EmptyState title={dict.searches.empty} action={{ href: '/search/', label: dict.nav.search }} /> : (
        <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <span className="flex-1 font-medium" dir="auto">{s.name}</span>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={s.alertsEnabled} onChange={async (e) => { await api.updateSavedSearch(s.id, { alertsEnabled: e.target.checked }); load(); }} />
                {dict.searches.alerts}
              </label>
              <Link href={`/search/?${savedSearchQuery(s.params)}`} className="btn-secondary !min-h-[44px] !py-1.5">{dict.searches.open}</Link>
              <button type="button" className="btn-ghost !min-h-[44px] !py-1.5 text-danger-600 dark:text-danger-300" onClick={async () => { await api.deleteSavedSearch(s.id); load(); }}>{dict.common.delete}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SearchesPage() {
  return <RequireAuth><Searches /></RequireAuth>;
}
