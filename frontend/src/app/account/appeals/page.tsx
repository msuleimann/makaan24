'use client';

import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import RequireAuth from '@/components/RequireAuth';
import { Alert, PageLoader, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';

type A = Awaited<ReturnType<typeof api.appeals>>[number];

function Appeals() {
  const { dict } = useI18n();
  const listing = useSearchParams().get('listing');
  const [items, setItems] = useState<A[] | null>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.appeals().then(setItems).catch(() => setItems([])), []);
  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!listing || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await api.appeal('LISTING', listing, text.trim());
      setText('');
      setMsg({ kind: 'success', text: dict.appeals.done });
      load();
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err, dict) });
    } finally {
      setBusy(false);
    }
  };

  if (!items) return <PageLoader />;
  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.appeals.title}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{dict.appeals.intro}</p>
      </div>
      {listing && (
        <form onSubmit={submit} className="card space-y-3 p-5">
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <label className="label" htmlFor="ap-text">{dict.appeals.text}</label>
          <textarea id="ap-text" className="input min-h-[120px]" required minLength={10} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} dir="auto" />
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />}{dict.appeals.submit}</button>
        </form>
      )}
      {items.length === 0 ? <p className="text-slate-600 dark:text-slate-400">{dict.appeals.empty}</p> : (
        <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((a) => (
            <li key={a.id} className="px-5 py-4 text-sm">
              <p className="font-semibold">{dict.appeals.statuses[a.status as 'OPEN']} · {formatDate(a.createdAt, dict.meta.locale)}</p>
              <p className="mt-1 whitespace-pre-line" dir="auto">{a.text}</p>
              {a.decisionReason && <p className="mt-2 text-slate-700 dark:text-slate-300">{dict.report.reason}: {a.decisionReason}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AppealsPage() {
  return <RequireAuth><Suspense fallback={<PageLoader />}><Appeals /></Suspense></RequireAuth>;
}
