'use client';

import { toLatinDigits } from '@/lib/numbers';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { FiBell, FiBookmark, FiBriefcase, FiChevronRight, FiFlag, FiHeart, FiList, FiLogOut, FiMessageSquare, FiShield } from 'react-icons/fi';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import RequireAuth from '@/components/RequireAuth';
import { Alert, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { isStaff, useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/lib/theme';

function Account() {
  const { dict, fmt, locale } = useI18n();
  const { user, setUser, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const [form, setForm] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', publicPhone: user?.publicPhone ?? '' });
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      setUser(await api.updateAccount({ name: form.name.trim(), phone: toLatinDigits(form.phone.trim()), publicPhone: toLatinDigits(form.publicPhone.trim()), locale }));
      setMsg({ kind: 'success', text: dict.account.saved });
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err, dict) });
    } finally {
      setBusy(false);
    }
  };

  const links = [
    { href: '/my-listings/', label: dict.nav.myListings, icon: FiList },
    { href: '/favorites/', label: dict.nav2.favorites, icon: FiHeart },
    { href: '/messages/', label: dict.nav2.messages, icon: FiMessageSquare },
    { href: '/notifications/', label: dict.nav2.notifications, icon: FiBell },
    { href: '/account/searches/', label: dict.nav2.searches, icon: FiBookmark },
    { href: '/account/agency/', label: dict.nav2.agency, icon: FiBriefcase },
    { href: '/account/appeals/', label: dict.nav2.appeals, icon: FiFlag },
    { href: '/account/security/', label: dict.nav2.security, icon: FiShield },
    ...(isStaff(user) ? [{ href: '/admin/', label: dict.nav2.admin, icon: FiShield }] : []),
  ];

  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.account.title}</h1>
        {user.createdAt && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{fmt(dict.account.memberSince, { date: formatDate(user.createdAt, dict.meta.locale) })}</p>}
      </div>

      <nav className="card divide-y divide-slate-100 dark:divide-slate-800" aria-label={dict.account.title}>
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60">
            <Icon className="h-5 w-5 text-slate-500" aria-hidden />
            <span className="flex-1 font-medium">{label}</span>
            <FiChevronRight className="h-4 w-4 text-slate-400 rtl:rotate-180" aria-hidden />
          </Link>
        ))}
      </nav>

      <form onSubmit={save} className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold">{dict.security.profile}</h2>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <div>
          <label className="label" htmlFor="a-email">{dict.auth.email}</label>
          <input id="a-email" className="input bg-slate-50 dark:bg-slate-800" value={user.email} disabled dir="ltr" />
        </div>
        <div>
          <label className="label" htmlFor="a-name">{dict.auth.name}</label>
          <input id="a-name" className="input" required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="a-phone">{dict.security.privatePhone}</label>
          <input id="a-phone" type="tel" className="input" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" />
        </div>
        <div>
          <label className="label" htmlFor="a-pphone">{dict.security.publicPhone}</label>
          <input id="a-pphone" type="tel" className="input" dir="ltr" value={form.publicPhone} onChange={(e) => setForm({ ...form, publicPhone: e.target.value })} aria-describedby="a-pphone-hint" />
          <p id="a-pphone-hint" className="hint">{dict.security.publicPhoneHint}</p>
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />}{dict.common.save}</button>
      </form>

      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold">{dict.account.preferences}</h2>
        <div className="flex items-center justify-between gap-4"><span>{dict.nav.language}</span><LanguageSwitcher /></div>
        <div className="flex items-center justify-between gap-4">
          <span id="dm-label">{dict.nav.darkMode}</span>
          <button type="button" role="switch" aria-checked={dark} aria-labelledby="dm-label" onClick={toggle} className={`relative h-7 w-12 rounded-full transition ${dark ? 'bg-brand-600' : 'bg-slate-400'}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${dark ? 'start-[22px]' : 'start-0.5'}`} />
          </button>
        </div>
      </section>

      <button type="button" className="btn-secondary w-full text-danger-600 dark:text-danger-300" onClick={() => logout()}>
        <FiLogOut className="h-4 w-4" aria-hidden />{dict.nav.logout}
      </button>
    </div>
  );
}

export default function AccountPage() {
  return <RequireAuth><Account /></RequireAuth>;
}
