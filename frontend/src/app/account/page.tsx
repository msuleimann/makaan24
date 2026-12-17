'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { FiLogOut } from 'react-icons/fi';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import RequireAuth from '@/components/RequireAuth';
import { Alert, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/lib/theme';

function Account() {
  const { dict, fmt } = useI18n();
  const { user, setUser, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      setUser(await api.updateProfile({ name: name.trim(), phone: phone.trim() }));
      setMsg({ kind: 'success', text: dict.account.saved });
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err, dict) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.account.title}</h1>
        {user.createdAt && <p className="mt-1 text-sm text-slate-500">{fmt(dict.account.memberSince, { date: formatDate(user.createdAt, dict.meta.locale) })}</p>}
      </div>

      <form onSubmit={save} className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold">{dict.account.profile}</h2>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <div>
          <label className="label" htmlFor="a-email">{dict.auth.email}</label>
          <input id="a-email" className="input bg-slate-50 dark:bg-slate-800" value={user.email} disabled dir="ltr" />
        </div>
        <div>
          <label className="label" htmlFor="a-name">{dict.auth.name}</label>
          <input id="a-name" className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="a-phone">{dict.auth.phone}</label>
          <input id="a-phone" type="tel" className="input" dir="ltr" pattern="\+?[\d\s\(\)\-]{6,20}" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <p className="hint">{dict.auth.phoneHint}</p>
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />}
          {dict.common.save}
        </button>
      </form>

      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold">{dict.account.preferences}</h2>
        <div className="flex items-center justify-between gap-4">
          <span>{dict.nav.language}</span>
          <LanguageSwitcher />
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>{dict.nav.darkMode}</span>
          <button
            type="button"
            role="switch"
            aria-checked={dark}
            onClick={toggle}
            className={`relative h-7 w-12 rounded-full transition ${dark ? 'bg-brand-600' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${dark ? 'start-[22px]' : 'start-0.5'}`} />
          </button>
        </div>
      </section>

      <button
        type="button"
        className="btn-secondary w-full text-red-600 dark:text-red-400"
        onClick={() => {
          logout();
          router.replace('/');
        }}
      >
        <FiLogOut className="h-4 w-4" />
        {dict.nav.logout}
      </button>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RequireAuth>
      <Account />
    </RequireAuth>
  );
}
