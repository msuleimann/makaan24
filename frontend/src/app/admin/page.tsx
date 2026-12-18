'use client';

import Link from 'next/link';
import Dialog from '@/components/Dialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { AdminAppeal, AdminReport, AdminUser, Agency, api } from '@/lib/api';
import { isStaff, useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatPrice } from '@/lib/format';
import { listingHref } from '@/lib/platform';
import type { Property } from '@/lib/types';

type Tab = 'dashboard' | 'listings' | 'reports' | 'appeals' | 'users' | 'agencies' | 'contacts' | 'audit';
const STAFF_TABS: Tab[] = ['dashboard', 'listings', 'reports', 'appeals', 'contacts'];
const ADMIN_TABS: Tab[] = ['users', 'agencies', 'audit'];

type Pending = { label: string; run: (reason: string) => Promise<unknown> };

/** Every staff decision needs a reason: it is sent to the affected person and kept in the audit log. */
function DecisionDialog({ pending, onClose, onDone }: { pending: Pending | null; onClose: () => void; onDone: (err?: unknown) => void }) {
  const { dict } = useI18n();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setReason(''), [pending]);
  const ok = reason.trim().length >= 5;
  return (
    <Dialog open={!!pending} onClose={onClose} title={pending?.label ?? ''}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!pending || !ok) return;
          setBusy(true);
          try {
            await pending.run(reason.trim());
            onDone();
          } catch (err) {
            onDone(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="decision-reason">{dict.admin.reason}</label>
          <textarea id="decision-reason" className="input min-h-[110px]" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={2000} required dir="auto" />
          <p className="hint">{dict.admin.reasonRequired}</p>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={!ok || busy}>{pending?.label}</button>
      </form>
    </Dialog>
  );
}

function Admin() {
  const { dict, fmt } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('dashboard');
  // Data is kept together with the tab it belongs to, so switching tabs never renders one tab's data with another's view.
  const [loaded, setLoaded] = useState<{ tab: Tab; value: unknown } | null>(null);
  const data = loaded?.tab === tab ? loaded.value : null;
  const seq = useRef(0);
  const [error, setError] = useState<unknown>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const confirm = (label: string, run: (reason: string) => Promise<unknown>) => setPending({ label, run });
  const locale = dict.meta.locale;

  const load = useCallback(async () => {
    const id = ++seq.current;
    setError(null);
    setLoaded(null);
    try {
      const loaders: Record<Tab, () => Promise<unknown>> = {
        dashboard: api.admin.dashboard,
        listings: () => api.admin.listings({ status: 'PENDING_REVIEW' }),
        reports: () => api.admin.reports({}),
        appeals: () => api.admin.appeals({}),
        users: () => api.admin.users({ q }),
        agencies: () => api.admin.agencies({ status: 'PENDING' }),
        contacts: () => api.admin.contacts({}),
        audit: () => api.admin.audit({ q }),
      };
      const value = await loaders[tab]();
      if (id === seq.current) setLoaded({ tab, value });
    } catch (err) {
      if (id === seq.current) setError(err);
    }
  }, [tab, q]);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>) => {
    setMsg(null);
    try {
      await fn();
      setMsg(dict.admin.done);
      await load();
    } catch (err) {
      setMsg(errorMessage(err, dict));
    }
  };

  if (!user || !isStaff(user)) return <div className="container-page py-10"><ErrorState message={dict.errors.notFoundText} /></div>;
  if (!user.mfaEnabled) return <div className="container-page py-10"><Alert>{dict.security.mfaRequiredStaff} <Link className="underline" href="/account/security/">{dict.admin.enableMfa}</Link></Alert></div>;
  const tabs = [...STAFF_TABS, ...(user.role === 'ADMIN' ? ADMIN_TABS : [])];

  const body = () => {
    if (error) return <ErrorState message={errorMessage(error, dict)} onRetry={load} />;
    if (!data) return <PageLoader />;
    switch (tab) {
      case 'dashboard': {
        const d = data as Record<string, number | Record<string, number>>;
        return (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Object.keys(dict.admin.stats).map((k) => (
                <div key={k} className="card p-4"><dt className="text-xs text-slate-600 dark:text-slate-400">{dict.admin.stats[k]}</dt><dd className="mt-1 text-2xl font-bold">{String(d[k] ?? 0)}</dd></div>
              ))}
            </dl>
            <dl className="card grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
              {Object.entries((d.listings as Record<string, number>) ?? {}).map(([k, v]) => <div key={k}><dt className="text-xs text-slate-600 dark:text-slate-400">{dict.statuses[k] ?? k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
          </div>
        );
      }
      case 'listings': {
        const items = (data as { items: Property[] }).items;
        if (!items.length) return <EmptyState title={dict.admin.empty} />;
        return (
          <ul className="space-y-4">
            {items.map((p) => (
              <li key={p.id} className="card space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/property/?id=${p.id}`} className="font-semibold underline" dir="auto">{p.title}</Link>
                  <span className="text-sm">{formatPrice(p.price, p.currency, locale)} · {p.city}</span>
                </div>
                <p className="line-clamp-3 text-sm text-slate-700 dark:text-slate-300" dir="auto">{p.description}</p>
                {!!p.reviewFlags?.length && (
                  <div className="space-y-1 rounded-lg border border-warning-300 bg-warning-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                    <p><strong>{dict.admin.flags}</strong> <span className="text-slate-600 dark:text-slate-400">– {dict.admin.reviewNote}</span></p>
                    <ul className="list-disc space-y-0.5 ps-5">
                      {p.reviewFlags.map((f) => (
                        <li key={f}><span className="font-medium">{dict.admin.flagNames[f] ?? f}:</span> {dict.admin.flagHelp[f] ?? ''}</li>
                      ))}
                    </ul>
                    {!!p.review?.duplicates.length && (
                      <div>
                        <p>{dict.admin.sameText}</p>
                        <ul className="ps-5">
                          {p.review.duplicates.map((d) => (
                            <li key={d.id}><Link className="link inline-flex min-h-[44px] items-center" href={`/property/?id=${d.id}`} dir="auto">{d.title}</Link> <span className="text-xs">({dict.statuses[d.status] ?? d.status})</span></li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
                {p.review && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {p.review.accountCreatedAt && fmt(dict.admin.accountAge, { date: formatDate(p.review.accountCreatedAt, locale) })}
                    {' · '}
                    {fmt(dict.admin.ownerRejected, { n: p.review.ownerRejected })}
                  </p>
                )}
                <div className="flex gap-2">
                  <button type="button" className="btn-primary !min-h-[44px] !py-1.5" onClick={() => act(() => api.admin.moderate(p.id, 'approve'))}>{dict.admin.approve}</button>
                  <button type="button" className="btn-secondary !min-h-[44px] !py-1.5" onClick={() => confirm(dict.admin.reject, (r) => api.admin.moderate(p.id, 'reject', r))}>{dict.admin.reject}</button>
                </div>
              </li>
            ))}
          </ul>
        );
      }
      case 'reports': {
        const items = (data as { items: AdminReport[] }).items;
        if (!items.length) return <EmptyState title={dict.admin.empty} />;
        return (
          <ul className="space-y-4">
            {items.map((r) => (
              <li key={r.id} className="card space-y-2 p-4 text-sm">
                <p><strong>{dict.report.categories[r.category] ?? r.category}</strong> · {r.targetType} · {r.trackingCode} · {formatDate(r.createdAt, locale)}</p>
                {r.targetType === 'LISTING' && <Link className="underline" href={`/property/?id=${r.targetId}`}>{dict.admin.target}</Link>}
                <p className="whitespace-pre-line" dir="auto">{r.explanation}</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(dict.admin.reportActions)
                    // Suspending accounts is for administrators only (enforced by the API as well).
                    .filter(([a]) => a === 'dismiss' || (a === 'suspend_user' && user.role === 'ADMIN') || (a === 'remove_listing' && r.targetType === 'LISTING') || (a === 'delete_message' && r.targetType === 'MESSAGE'))
                    .map(([a, label]) => (
                      <button key={a} type="button" className={a === 'dismiss' ? 'btn-secondary !min-h-[44px] !py-1.5' : 'btn-primary !min-h-[44px] !py-1.5'} onClick={() => confirm(label, (reason) => api.admin.decideReport(r.id, a, reason))}>{label}</button>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        );
      }
      case 'appeals': {
        const items = data as AdminAppeal[];
        if (!items.length) return <EmptyState title={dict.admin.empty} />;
        return (
          <ul className="space-y-4">
            {items.map((a) => (
              <li key={a.id} className="card space-y-2 p-4 text-sm">
                <p><strong>{a.targetType}</strong> · {formatDate(a.createdAt, locale)} {a.targetType === 'LISTING' && <Link className="underline" href={`/property/?id=${a.targetId}`}>{dict.admin.target}</Link>}</p>
                <p className="whitespace-pre-line" dir="auto">{a.text}</p>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary !min-h-[44px] !py-1.5" onClick={() => confirm(dict.admin.uphold, (r) => api.admin.decideAppeal(a.id, 'UPHELD', r))}>{dict.admin.uphold}</button>
                  <button type="button" className="btn-primary !min-h-[44px] !py-1.5" onClick={() => confirm(dict.admin.reverse, (r) => api.admin.decideAppeal(a.id, 'REVERSED', r))}>{dict.admin.reverse}</button>
                </div>
              </li>
            ))}
          </ul>
        );
      }
      case 'users': {
        const items = (data as { items: AdminUser[] }).items;
        return (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-start text-xs text-slate-600 dark:text-slate-400"><tr><th className="p-3 text-start">E-Mail</th><th className="p-3 text-start">{dict.admin.role}</th><th className="p-3 text-start">{dict.admin.status}</th><th className="p-3" /></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3"><span dir="ltr">{u.email}</span><br /><span className="text-xs text-slate-600 dark:text-slate-400">{u.name} · {u._count.properties} · 2FA {u.mfaEnabled ? '✓' : '–'}</span></td>
                    <td className="p-3">
                      <label className="sr-only" htmlFor={`role-${u.id}`}>{dict.admin.role}</label>
                      <select id={`role-${u.id}`} className="input !py-1.5" value={u.role} disabled={u.id === user.id} onChange={(e) => { const role = e.target.value; confirm(dict.admin.roles[role as keyof typeof dict.admin.roles] ?? role, (r) => api.admin.setRole(u.id, role, r)); }}>
                        {Object.entries(dict.admin.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </td>
                    <td className="p-3">{dict.admin.accountStatus[u.status] ?? u.status}{u.suspendedUntil ? ` · ${dict.admin.until} ${formatDate(u.suspendedUntil, locale)}` : ''}</td>
                    <td className="space-x-1 p-3 text-end rtl:space-x-reverse">
                      {u.id !== user.id && (u.status === 'ACTIVE' ? (
                        <>
                          <button type="button" className="btn-secondary !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => confirm(dict.admin.suspend, (r) => api.admin.setUserStatus(u.id, { status: 'SUSPENDED', reason: r, until: new Date(Date.now() + 14 * 86_400_000).toISOString() }))}>{dict.admin.suspend}</button>
                          <button type="button" className="btn-danger !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => confirm(dict.admin.ban, (r) => api.admin.setUserStatus(u.id, { status: 'BANNED', reason: r }))}>{dict.admin.ban}</button>
                        </>
                      ) : (
                        <button type="button" className="btn-secondary !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => confirm(dict.admin.activate, (r) => api.admin.setUserStatus(u.id, { status: 'ACTIVE', reason: r }))}>{dict.admin.activate}</button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case 'agencies': {
        const items = data as Agency[];
        if (!items.length) return <EmptyState title={dict.admin.empty} />;
        return (
          <ul className="space-y-4">
            {items.map((a) => (
              <li key={a.id} className="card space-y-1 p-4 text-sm">
                <p className="font-semibold">{a.name} – {a.legalName}</p>
                <p>{a.address} · <span dir="ltr">{a.email}</span></p>
                <p>{a.registerInfo} {a.vatId} {a.licenseInfo}</p>
                <div className="flex gap-2 pt-2">
                  <button type="button" className="btn-primary !min-h-[44px] !py-1.5" onClick={() => act(() => api.admin.decideAgency(a.id, 'VERIFIED', window.prompt(dict.admin.reason) ?? undefined))}>{dict.admin.verify}</button>
                  <button type="button" className="btn-secondary !min-h-[44px] !py-1.5" onClick={() => confirm(dict.admin.reject, (r) => api.admin.decideAgency(a.id, 'REJECTED', r))}>{dict.admin.reject}</button>
                </div>
              </li>
            ))}
          </ul>
        );
      }
      case 'contacts': {
        const items = data as { id: string; topic: string; email: string; message: string; createdAt: string }[];
        if (!items.length) return <EmptyState title={dict.admin.empty} />;
        return (
          <ul className="space-y-4">
            {items.map((c) => (
              <li key={c.id} className="card space-y-2 p-4 text-sm">
                <p><strong>{dict.contact.topics[c.topic] ?? c.topic}</strong> · <span dir="ltr">{c.email}</span> · {formatDate(c.createdAt, locale)}</p>
                <p className="whitespace-pre-line" dir="auto">{c.message}</p>
                <button type="button" className="btn-secondary !min-h-[44px] !py-1.5" onClick={() => act(() => api.admin.handleContact(c.id))}>{dict.admin.markHandled}</button>
              </li>
            ))}
          </ul>
        );
      }
      case 'audit': {
        const items = (data as { items: { id: string; actorId: string | null; action: string; targetType: string | null; targetId: string | null; reason: string | null; createdAt: string }[] }).items;
        return (
          <div className="card overflow-x-auto">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((l) => (
                  <tr key={l.id}><td className="p-2 whitespace-nowrap">{new Date(l.createdAt).toLocaleString(locale)}</td><td className="p-2 font-mono">{l.action}</td><td className="p-2 font-mono">{l.targetType} {l.targetId?.slice(0, 8)}</td><td className="p-2 font-mono">{l.actorId?.slice(0, 8)}</td><td className="p-2" dir="auto">{l.reason}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
    }
  };

  return (
    <div className="container-page py-8">
      <h1 className="mb-4 text-2xl font-bold sm:text-3xl">{dict.admin.title}</h1>
      <div role="tablist" className="mb-6 flex flex-wrap gap-1">
        {tabs.map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === t ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{dict.admin.tabs[t]}</button>
        ))}
      </div>
      {(tab === 'users' || tab === 'audit') && (
        <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <label htmlFor="adm-q" className="sr-only">{dict.admin.search}</label>
          <input id="adm-q" className="input max-w-xs" placeholder={dict.admin.search} value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      )}
      {msg && <div className="mb-4"><Alert kind="info">{msg}</Alert></div>}
      <div role="tabpanel">{body()}</div>
      <DecisionDialog
        pending={pending}
        onClose={() => setPending(null)}
        onDone={async (err) => {
          setPending(null);
          setMsg(err ? errorMessage(err, dict) : dict.admin.done);
          if (!err) await load();
        }}
      />
    </div>
  );
}

export default function AdminPage() {
  return <RequireAuth><Admin /></RequireAuth>;
}
