'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { Alert, Spinner } from './States';

/** Only allow redirects to local paths (prevents open redirects). */
function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/my-listings/';
}

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { dict } = useI18n();
  const { user, login, register } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register' && !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(form.password)) {
      setError(dict.auth.weakPassword);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') await login(form.email.trim(), form.password);
      else await register({ name: form.name.trim(), email: form.email.trim(), password: form.password, phone: form.phone.trim() || undefined });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError(dict.auth.invalidCredentials);
      else if (err instanceof ApiError && err.status === 400 && mode === 'register') setError(err.details?.some((d) => d.includes('password')) ? dict.auth.weakPassword : dict.errors.generic);
      else setError(errorMessage(err, dict));
    } finally {
      setBusy(false);
    }
  };

  const isLogin = mode === 'login';
  const nextQuery = next !== '/my-listings/' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <div className="container-page flex justify-center py-10 sm:py-16">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{isLogin ? dict.auth.loginTitle : dict.auth.registerTitle}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{isLogin ? dict.auth.loginSubtitle : dict.auth.registerSubtitle}</p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate={false}>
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
            <label className="label" htmlFor="password">{dict.auth.password}</label>
            <input
              id="password"
              type="password"
              className="input"
              required
              minLength={isLogin ? 1 : 8}
              maxLength={128}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              dir="ltr"
              value={form.password}
              onChange={set('password')}
            />
            {!isLogin && <p className="hint">{dict.auth.passwordHint}</p>}
          </div>
          {!isLogin && (
            <div>
              <label className="label" htmlFor="phone">
                {dict.auth.phone} <span className="font-normal text-slate-400">({dict.common.optional})</span>
              </label>
              <input id="phone" type="tel" className="input" autoComplete="tel" inputMode="tel" dir="ltr" placeholder="+963 9xx xxx xxx" pattern="\+?[\d\s\(\)\-]{6,20}" value={form.phone} onChange={set('phone')} />
              <p className="hint">{dict.auth.phoneHint}</p>
            </div>
          )}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />}
            {isLogin ? dict.auth.submitLogin : dict.auth.submitRegister}
          </button>
          {!isLogin && <p className="hint text-center">{dict.auth.acceptTerms} <Link href="/legal/" className="underline">{dict.nav.legal}</Link></p>}
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          {isLogin ? dict.auth.noAccount : dict.auth.haveAccount}{' '}
          <Link href={`${isLogin ? '/register/' : '/login/'}${nextQuery}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
            {isLogin ? dict.nav.register : dict.nav.login}
          </Link>
        </p>
      </div>
    </div>
  );
}
