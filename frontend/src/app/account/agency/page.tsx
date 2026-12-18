'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import RequireAuth from '@/components/RequireAuth';
import { Alert, PageLoader, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api, AgencyInput, AgencyMembership } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';

const EMPTY: AgencyInput = { name: '', legalName: '', address: '', email: '', phone: '', registerInfo: '', vatId: '', licenseInfo: '' };
const FIELDS: (keyof AgencyInput)[] = ['name', 'legalName', 'address', 'email', 'phone', 'registerInfo', 'vatId', 'licenseInfo'];
const REQUIRED: (keyof AgencyInput)[] = ['name', 'legalName', 'address', 'email'];

function Agency() {
  const { dict } = useI18n();
  const { user } = useAuth();
  const [m, setM] = useState<AgencyMembership | null | undefined>(undefined);
  const [form, setForm] = useState<AgencyInput>(EMPTY);
  const [member, setMember] = useState('');
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await api.myAgencies().catch(() => []);
    const first = list[0] ?? null;
    setM(first);
    if (first) setForm(Object.fromEntries(FIELDS.map((k) => [k, (first.agency[k] as string) ?? ''])) as unknown as AgencyInput);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ kind: 'success', text: ok });
      await load();
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err, dict) });
    } finally {
      setBusy(false);
    }
  };

  const clean = (): AgencyInput => Object.fromEntries(Object.entries(form).filter(([, v]) => v && String(v).trim()).map(([k, v]) => [k, String(v).trim()])) as unknown as AgencyInput;
  const save = (e: FormEvent) => {
    e.preventDefault();
    run(() => (m ? api.updateAgency(m.agencyId, clean()) : api.createAgency(clean())), dict.agency.saved);
  };

  if (m === undefined || !user) return <PageLoader />;
  const owner = !m || m.role === 'OWNER';

  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.agency.title}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{dict.agency.intro}</p>
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <form onSubmit={save} className="card space-y-4 p-5 sm:p-6">
        {FIELDS.map((k) => (
          <div key={k}>
            <label className="label" htmlFor={`ag-${k}`}>{dict.agency[k]}{!REQUIRED.includes(k) && <span className="font-normal text-slate-500"> ({dict.common.optional})</span>}</label>
            <input id={`ag-${k}`} className="input" required={REQUIRED.includes(k)} disabled={!owner} type={k === 'email' ? 'email' : 'text'} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </div>
        ))}
        {owner && <button type="submit" className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />}{m ? dict.agency.save : dict.agency.create}</button>}
      </form>
      {m && (
        <>
          <section className="card space-y-3 p-5 sm:p-6">
            <h2 className="text-lg font-bold">{dict.agency.verification}</h2>
            <p className="font-semibold">{dict.agency.statuses[m.agency.verificationStatus]}</p>
            {m.agency.verificationNote && <p className="text-sm">{m.agency.verificationNote}</p>}
            <p className="hint">{dict.agency.verificationHint}</p>
            {owner && (m.agency.verificationStatus === 'UNVERIFIED' || m.agency.verificationStatus === 'REJECTED') && (
              <button type="button" className="btn-secondary" onClick={() => run(() => api.requestAgencyVerification(m.agencyId), dict.admin.done)}>{dict.agency.requestVerification}</button>
            )}
          </section>
          <section className="card space-y-3 p-5 sm:p-6">
            <h2 className="text-lg font-bold">{dict.agency.members}</h2>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {m.agency.members.map((x) => (
                <li key={x.userId} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span>{x.user.name} <span className="text-slate-500" dir="ltr">{x.user.email}</span> · {x.role === 'OWNER' ? dict.agency.owner : dict.agency.staff}</span>
                  {owner && x.userId !== user.id && <button type="button" className="btn-ghost !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => run(() => api.removeAgencyMember(m.agencyId, x.userId), dict.admin.done)}>{dict.agency.remove}</button>}
                </li>
              ))}
            </ul>
            {owner && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => api.addAgencyMember(m.agencyId, member.trim()), dict.admin.done); }}>
                <label htmlFor="ag-member" className="sr-only">{dict.agency.addMember}</label>
                <input id="ag-member" type="email" className="input flex-1" placeholder={dict.agency.addMember} dir="ltr" value={member} onChange={(e) => setMember(e.target.value)} required />
                <button type="submit" className="btn-secondary" disabled={busy}>{dict.agency.add}</button>
              </form>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function AgencyPage() {
  return <RequireAuth><Agency /></RequireAuth>;
}
