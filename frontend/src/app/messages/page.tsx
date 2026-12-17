'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { FiFlag, FiSlash } from 'react-icons/fi';
import Dialog from '@/components/Dialog';
import ReportForm from '@/components/ReportForm';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, PageLoader, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { listingHref } from '@/lib/platform';
import type { Conversation, ConversationSummary } from '@/lib/types';

function Messages() {
  const { dict, fmt } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const selected = useSearchParams().get('c');
  const [list, setList] = useState<ConversationSummary[] | null>(null);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => api.conversations().then(setList).catch(() => setList([])), []);
  useEffect(() => {
    loadList();
  }, [loadList]);
  useEffect(() => {
    setConv(null);
    setError(null);
    if (selected) api.conversation(selected).then(setConv).catch((e) => setError(errorMessage(e, dict)));
  }, [selected, dict]);
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [conv]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!conv || busy || body.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      setConv(await api.sendMessage(conv.id, body.trim()));
      setBody('');
      loadList();
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setBusy(false);
    }
  };

  if (!list || !user) return <PageLoader />;
  // The other party is null after they deleted their account.
  const other = (c: ConversationSummary) => (c.buyer?.id === user.id ? c.seller : c.buyer) ?? { id: '', name: dict.messages.deletedUser };
  const lastOther = conv ? [...conv.messages].reverse().find((m) => m.senderId !== user.id) : undefined;

  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{dict.messages.title}</h1>
      {list.length === 0 ? <EmptyState title={dict.messages.empty} action={{ href: '/search/', label: dict.nav.search }} /> : (
        <div className="grid gap-4 md:grid-cols-[300px_1fr]">
          <ul className={`card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800 ${selected ? 'hidden md:block' : ''}`}>
            {list.map((c) => {
              const last = c.messages[0];
              const unread = last && last.senderId !== user.id && !last.readAt;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => router.push(`/messages/?c=${c.id}`)} aria-current={selected === c.id} className={`block w-full px-4 py-3 text-start hover:bg-slate-50 dark:hover:bg-slate-800/60 ${selected === c.id ? 'bg-brand-50 dark:bg-brand-950/40' : ''}`}>
                    <span className="flex items-center justify-between gap-2"><span className={`truncate ${unread ? 'font-bold' : 'font-medium'}`}>{other(c).name}</span>{unread && <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden />}</span>
                    <span className="block truncate text-xs text-slate-600 dark:text-slate-400" dir="auto">{c.property.title}</span>
                    {last && <span className="mt-1 block truncate text-sm text-slate-700 dark:text-slate-300" dir="auto">{last.body}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <section className={`card flex min-h-[420px] flex-col ${selected ? '' : 'hidden md:flex'}`} aria-live="polite">
            {!selected ? <p className="m-auto text-slate-600 dark:text-slate-400">{dict.messages.select}</p> : !conv ? (error ? <div className="p-5"><Alert>{error}</Alert></div> : <PageLoader />) : (
              <>
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
                  <div className="min-w-0">
                    <button type="button" className="me-2 text-sm underline md:hidden" onClick={() => router.push('/messages/')}>{dict.common.back}</button>
                    <p className="font-semibold">{other(conv).name}</p>
                    <Link href={listingHref(conv.property.id)} className="block truncate text-xs text-brand-700 underline dark:text-brand-300" dir="auto">{fmt(dict.messages.aboutListing, { title: conv.property.title })}</Link>
                  </div>
                  <div className="flex gap-1">
                    {lastOther && <button type="button" className="btn-ghost !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => setReportId(lastOther.id)}><FiFlag className="h-4 w-4" aria-hidden />{dict.messages.reportMessage}</button>}
                    <button type="button" className="btn-ghost !min-h-[32px] !px-2 !py-1 text-xs" onClick={async () => { await (conv.blockedByMe ? api.unblock(conv.id) : api.block(conv.id)); setConv(await api.conversation(conv.id)); }}>
                      <FiSlash className="h-4 w-4" aria-hidden />{conv.blockedByMe ? dict.messages.unblock : dict.messages.block}
                    </button>
                  </div>
                </header>
                <ol className="flex-1 space-y-3 overflow-y-auto p-4">
                  {conv.messages.map((m) => {
                    const mine = m.senderId === user.id;
                    return (
                      <li key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${mine ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                          <p className="whitespace-pre-line" dir="auto">{m.body}</p>
                          <p className={`mt-1 text-[11px] ${mine ? 'text-brand-100' : 'text-slate-600 dark:text-slate-400'}`}>{mine ? dict.messages.you : other(conv).name} · {formatDate(m.createdAt, dict.meta.locale)}</p>
                        </div>
                      </li>
                    );
                  })}
                  <div ref={end} />
                </ol>
                {conv.otherDeleted ? <p className="border-t border-slate-200 p-4 text-sm dark:border-slate-800">{dict.messages.otherDeleted}</p> : conv.blockedByMe ? <p className="border-t border-slate-200 p-4 text-sm dark:border-slate-800">{dict.messages.blockedByMe}</p> : (
                  <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
                    {error && <span className="sr-only" role="alert">{error}</span>}
                    <label htmlFor="reply" className="sr-only">{dict.messages.placeholder}</label>
                    <textarea id="reply" rows={2} className="input flex-1 resize-none" maxLength={2000} placeholder={dict.messages.placeholder} value={body} onChange={(e) => setBody(e.target.value)} dir="auto" />
                    <button type="submit" className="btn-primary" disabled={busy || body.trim().length < 2}>{busy && <Spinner className="h-4 w-4 text-white" />}{dict.messages.send}</button>
                  </form>
                )}
                {error && <div className="px-4 pb-3"><Alert>{error}</Alert></div>}
              </>
            )}
          </section>
        </div>
      )}
      <Dialog open={!!reportId} onClose={() => setReportId(null)} title={dict.report.title}>
        {reportId && <ReportForm targetType="MESSAGE" targetId={reportId} />}
      </Dialog>
    </div>
  );
}

export default function MessagesPage() {
  return <RequireAuth><Suspense fallback={<PageLoader />}><Messages /></Suspense></RequireAuth>;
}
