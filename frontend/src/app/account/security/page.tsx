'use client';

import QRCode from 'qrcode';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import RequireAuth from '@/components/RequireAuth';
import { Alert, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';

type Msg = { kind: 'success' | 'error' | 'info'; text: string } | null;

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Security() {
  const { dict, fmt } = useI18n();
  const { user, setUser } = useAuth();
  const [msg, setMsg] = useState<Record<string, Msg>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [mail, setMail] = useState({ email: '', password: '' });
  const [mfa, setMfa] = useState<{ step: 'idle' | 'password' | 'scan' | 'codes'; password: string; secret?: string; qr?: string; code: string; codes?: string[] }>({ step: 'idle', password: '', code: '' });
  const [sessions, setSessions] = useState<{ id: string; userAgent: string | null; lastUsedAt: string }[]>([]);
  const [del, setDel] = useState({ password: '', code: '' });

  const loadSessions = useCallback(() => api.sessions().then(setSessions).catch(() => {}), []);
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const run = async (key: string, fn: () => Promise<unknown>, success?: string) => {
    if (busy) return;
    setBusy(key);
    setMsg((m) => ({ ...m, [key]: null }));
    try {
      await fn();
      if (success) setMsg((m) => ({ ...m, [key]: { kind: 'success', text: success } }));
    } catch (err) {
      setMsg((m) => ({ ...m, [key]: { kind: 'error', text: errorMessage(err, dict) } }));
    } finally {
      setBusy(null);
    }
  };

  if (!user) return null;
  const show = (k: string) => msg[k] && <Alert kind={msg[k]!.kind}>{msg[k]!.text}</Alert>;
  const btn = (k: string, label: string, cls = 'btn-primary') => (
    <button type="submit" className={cls} disabled={!!busy}>{busy === k && <Spinner className="h-4 w-4" />}{label}</button>
  );

  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">{dict.security.title}</h1>

      <Card title={dict.security.changePassword}>
        <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); run('pw', async () => { await api.changePassword(pw.current, pw.next); setPw({ current: '', next: '' }); loadSessions(); }, dict.security.passwordChanged); }}>
          {show('pw')}
          <div><label className="label" htmlFor="pw-c">{dict.security.currentPassword}</label><input id="pw-c" type="password" className="input" required autoComplete="current-password" dir="ltr" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
          <div><label className="label" htmlFor="pw-n">{dict.security.newPassword}</label><input id="pw-n" type="password" className="input" required minLength={10} autoComplete="new-password" dir="ltr" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} aria-describedby="pw-h" /><p id="pw-h" className="hint">{dict.auth.passwordHint}</p></div>
          {btn('pw', dict.common.save)}
        </form>
      </Card>

      <Card title={dict.security.changeEmail}>
        <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); run('mail', async () => { await api.changeEmail(mail.email.trim(), mail.password); setMail({ email: '', password: '' }); }, dict.security.emailChangeSent); }}>
          {show('mail')}
          <div><label className="label" htmlFor="m-e">{dict.security.newEmail}</label><input id="m-e" type="email" className="input" required dir="ltr" autoComplete="email" value={mail.email} onChange={(e) => setMail({ ...mail, email: e.target.value })} /></div>
          <div><label className="label" htmlFor="m-p">{dict.security.currentPassword}</label><input id="m-p" type="password" className="input" required dir="ltr" autoComplete="current-password" value={mail.password} onChange={(e) => setMail({ ...mail, password: e.target.value })} /></div>
          {btn('mail', dict.common.save)}
        </form>
      </Card>

      <Card title={dict.security.mfa}>
        {show('mfa')}
        <p className="text-sm">{user.mfaEnabled ? dict.security.mfaOn : dict.security.mfaOff}</p>
        {!user.mfaEnabled && mfa.step === 'idle' && <button type="button" className="btn-primary" onClick={() => setMfa({ ...mfa, step: 'password' })}>{dict.security.mfaStart}</button>}
        {mfa.step === 'password' && (
          <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); run('mfa', async () => { const s = await api.mfaSetup(mfa.password); const qr = await QRCode.toDataURL(s.otpauthUrl, { margin: 1, width: 220 }); setMfa({ ...mfa, step: 'scan', secret: s.secret, qr, password: '' }); }); }}>
            <div><label className="label" htmlFor="mfa-p">{dict.security.currentPassword}</label><input id="mfa-p" type="password" className="input" required dir="ltr" autoComplete="current-password" value={mfa.password} onChange={(e) => setMfa({ ...mfa, password: e.target.value })} /></div>
            {btn('mfa', dict.security.mfaStart)}
          </form>
        )}
        {mfa.step === 'scan' && (
          <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); run('mfa', async () => { const r = await api.mfaEnable(mfa.code.trim()); setMfa({ ...mfa, step: 'codes', codes: r.recoveryCodes, code: '' }); setUser({ ...user, mfaEnabled: true }); }); }}>
            <p className="text-sm">{dict.security.mfaScan}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mfa.qr} alt="QR" width={220} height={220} className="rounded-lg bg-white p-2" />
            <p className="text-sm">{dict.security.mfaKey}: <code className="select-all break-all rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800" dir="ltr">{mfa.secret}</code></p>
            <div><label className="label" htmlFor="mfa-c">{dict.security.mfaEnterCode}</label><input id="mfa-c" className="input w-40 text-center tracking-widest" required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" dir="ltr" value={mfa.code} onChange={(e) => setMfa({ ...mfa, code: e.target.value })} /></div>
            {btn('mfa', dict.security.mfaEnable)}
          </form>
        )}
        {mfa.step === 'codes' && mfa.codes && (
          <div className="space-y-2">
            <p className="font-semibold">{dict.security.mfaRecoveryTitle}</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">{dict.security.mfaRecoveryText}</p>
            <ul className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-3 font-mono text-sm dark:bg-slate-800" dir="ltr">{mfa.codes.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        )}
      </Card>

      <Card title={dict.security.sessions}>
        {show('sessions')}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block truncate" dir="ltr">{s.userAgent || dict.security.unknownDevice}</span>
                <span className="text-xs text-slate-600 dark:text-slate-400">{fmt(dict.security.lastUsed, { date: formatDate(s.lastUsedAt, dict.meta.locale) })}</span>
              </span>
              <button type="button" className="btn-ghost !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => run('sessions', async () => { await api.revokeSession(s.id); await loadSessions(); })}>{dict.security.revoke}</button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-secondary" onClick={() => run('sessions', () => api.logoutAll())}>{dict.security.logoutAll}</button>
      </Card>

      <Card title={dict.security.privacy}>
        {show('export')}
        <p className="text-sm text-slate-600 dark:text-slate-400">{dict.security.exportHint}</p>
        <button type="button" className="btn-secondary" onClick={() => run('export', async () => {
          const data = await api.exportData();
          const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = 'makaan24-data.json';
          a.click();
          URL.revokeObjectURL(url);
        })}>{busy === 'export' && <Spinner className="h-4 w-4" />}{dict.security.exportData}</button>
      </Card>

      <Card title={dict.security.deleteAccount}>
        <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); if (!window.confirm(dict.security.deleteConfirm)) return; run('delete', async () => { await api.deleteAccount(del.password, del.code); window.location.href = '/'; }); }}>
          {show('delete')}
          <p className="text-sm text-slate-600 dark:text-slate-400">{dict.security.deleteHint}</p>
          <div><label className="label" htmlFor="d-p">{dict.security.currentPassword}</label><input id="d-p" type="password" className="input" required dir="ltr" autoComplete="current-password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} /></div>
          {user.mfaEnabled && <div><label className="label" htmlFor="d-c">{dict.security.codeIfEnabled}</label><input id="d-c" className="input w-48" dir="ltr" autoComplete="one-time-code" value={del.code} onChange={(e) => setDel({ ...del, code: e.target.value })} /></div>}
          {btn('delete', dict.security.deleteConfirm, 'btn-danger')}
        </form>
      </Card>
    </div>
  );
}

export default function SecurityPage() {
  return <RequireAuth><Security /></RequireAuth>;
}
