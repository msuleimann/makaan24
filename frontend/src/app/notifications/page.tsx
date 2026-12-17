'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import RequireAuth from '@/components/RequireAuth';
import { EmptyState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { listingHref } from '@/lib/platform';

type N = Awaited<ReturnType<typeof api.notifications>>['items'][number];

function Notifications() {
  const { dict, fmt } = useI18n();
  const [items, setItems] = useState<N[] | null>(null);
  useEffect(() => {
    api.notifications().then((r) => {
      setItems(r.items);
      if (r.unreadCount) api.readNotifications().catch(() => {});
    }).catch(() => setItems([]));
  }, []);
  if (!items) return <PageLoader />;
  const href = (n: N) => (n.data?.conversationId ? `/messages/?c=${n.data.conversationId}` : n.data?.propertyId ? (n.type === 'listing.approved' ? listingHref(n.data.propertyId) : `/listings/edit/?id=${n.data.propertyId}`) : n.type === 'savedSearch.matches' ? '/account/searches/' : null);
  return (
    <div className="container-page max-w-2xl py-8">
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{dict.notifications.title}</h1>
      {items.length === 0 ? <EmptyState title={dict.notifications.empty} /> : (
        <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((n) => {
            const text = fmt(dict.notifications.types[n.type] ?? n.type, { title: '', reason: '', count: '', name: '', ...(n.data ?? {}) });
            const link = href(n);
            return (
              <li key={n.id} className={`px-5 py-4 ${n.readAt ? '' : 'bg-brand-50/60 dark:bg-brand-950/30'}`}>
                {link ? <Link href={link} className="font-medium hover:underline" dir="auto">{text}</Link> : <p className="font-medium" dir="auto">{text}</p>}
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{formatDate(n.createdAt, dict.meta.locale)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return <RequireAuth><Notifications /></RequireAuth>;
}
