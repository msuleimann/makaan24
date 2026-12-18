'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { Alert, Spinner } from './States';

/** Only allow redirects to local paths (prevents open redirects). */
export function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/my-listings/';
}

export const PASSWORD_RULE = /^(?=.*[A-Za-z\u0600-\u06FF])(?=.*\d).{10,128}$/;

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="container-page flex justify-center py-10 sm:py-16">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { dict, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [form, setForm] = useState({ name: '', email: '', password: '', accept: false });
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);

  const set = (k: 'name' | 'email' | 'password') => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (mode === 'register') {
      if (!PASSWORD_RULE.test(form.password)) return setError(dict.auth.weakPassword);
      if (!form.accept) return setError(dict.auth2.mustAccept);
    }
    setBusy(true);
    try {
      if (mfaToken) {
        await api.loginMfa(mfaToken, code.trim());
      } else if (mode === 'login') {
        const res = await api.login(form.email.trim(), form.password);
        if ('mfaRequired' in res) setMfaToken(res.mfaToken);
      } else {
        await api.register({ name: form.name.trim(), email: form.email.trim(), password: form.password, locale, acceptTerms: true });
        setDone(true);
      }
    } catch (err) {
      setError(errorMessage(err, dict));
      if (mfaToken) setCode('');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthCard title={dict.auth2.registeredTitle}>
        <Alert kind="success">{dict.auth2.registeredText}</Alert>
        <Link href="/login/" className="btn-primary mt-6 w-full">{dict.nav.login}</Link>
      </AuthCard>
    );
  }

  if (mfaToken) {
    return (
      <AuthCard title={dict.auth2.mfaTitle} subtitle={dict.auth2.mfaText}>
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <div>
            <label className="label" htmlFor="code">{dict.auth2.mfaCode}</label>
            <input id="code" className="input text-center text-lg tracking-widest" autoComplete="one-time-code" inputMode="text" maxLength={20} required autoFocus dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />}
            {dict.auth2.mfaSubmit}
          </button>
        </form>
      </AuthCard>
    );
  }

  const isLogin = mode === 'login';
  const nextQuery = next !== '/my-listings/' ? `?next=${encodeURIComponent(next)}` : '';
  const [termsBefore, termsAfter] = dict.auth2.acceptTerms.split('{terms}');
  const [middle, privacyAfter] = (termsAfter ?? '').split('{privacy}');

  return (
    <AuthCard title={isLogin ? dict.auth.loginTitle : dict.auth.registerTitle} subtitle={isLogin ? dict.auth.loginSubtitle : dict.auth.registerSubtitle}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        {!isLogin && (
          <div>
            <label className="label" htmlFor="name">{dict.auth.name}</label>
            <input id="name" className="input" required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">{dict.auth.email}</label>
          <input id="email" type="email" className="input" required autoComplete="email" inputMode="email" dir="ltr" value={form.email} onChange={set('email')} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">{dict.auth.password}</label>
            {isLogin && <Link href="/forgot-password/" className="inline-flex min-h-[44px] items-center text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">{dict.auth2.forgotLink}</Link>}
          </div>
          <input id="password" type="password" className="input" required minLength={isLogin ? 1 : 10} maxLength={128} autoComplete={isLogin ? 'current-password' : 'new-password'} dir="ltr" value={form.password} onChange={set('password')} aria-describedby={isLogin ? undefined : 'pw-hint'} />
          {!isLogin && <p id="pw-hint" className="hint">{dict.auth.passwordHint}</p>}
        </div>
        {!isLogin && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 rounded border-slate-300" checked={form.accept} onChange={(e) => setForm((f) => ({ ...f, accept: e.target.checked }))} required />
            <span>
              {termsBefore}
              <Link href="/agb/" className="font-semibold underline" target="_blank">{dict.nav2.terms}</Link>
              {middle}
              <Link href="/datenschutz/" className="font-semibold underline" target="_blank">{dict.nav2.privacy}</Link>
              {privacyAfter}
            </span>
          </label>
        )}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />}
          {isLogin ? dict.auth.submitLogin : dict.auth.submitRegister}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        {isLogin ? dict.auth.noAccount : dict.auth.haveAccount}{' '}
        <Link href={`${isLogin ? '/register/' : '/login/'}${nextQuery}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
          {isLogin ? dict.nav.register : dict.nav.login}
        </Link>
      </p>
    </AuthCard>
  );
}
