'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { AuthCard, PASSWORD_RULE } from './AuthForm';
import { Alert, PageLoader, Spinner } from './States';

type Kind = 'verify' | 'reset' | 'setup' | 'confirmEmail';

function TokenView({ kind }: { kind: Kind }) {
  const { dict } = useI18n();
  const token = useSearchParams().get('token') || '';
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const ran = useRef(false);

  // Links that only confirm something run once automatically.
  useEffect(() => {
    if ((kind !== 'verify' && kind !== 'confirmEmail') || ran.current) return;
    ran.current = true;
    setState('busy');
    (kind === 'verify' ? api.verifyEmail(token) : api.confirmEmailChange(token))
      .then(() => setState('done'))
      .catch((e) => {
        setError(errorMessage(e, dict));
        setState('error');
      });
  }, [kind, token, dict]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'busy') return;
    if (!PASSWORD_RULE.test(password)) return setError(dict.auth.weakPassword);
    setState('busy');
    setError(null);
    try {
      await (kind === 'reset' ? api.resetPassword(token, password) : api.setupAccount(token, password));
      setState('done');
    } catch (err) {
      setError(errorMessage(err, dict));
      setState('error');
    }
  };

  const titles: Record<Kind, string> = {
    verify: dict.auth2.verifyTitle,
    reset: dict.auth2.resetTitle,
    setup: dict.auth2.setupTitle,
    confirmEmail: dict.auth2.emailConfirmTitle,
  };
  const doneText: Record<Kind, string> = {
    verify: dict.auth2.verifiedText,
    reset: dict.auth2.resetDone,
    setup: dict.auth2.setupDone,
    confirmEmail: dict.auth2.emailConfirmed,
  };

  return (
    <AuthCard title={titles[kind]} subtitle={kind === 'setup' ? dict.auth2.setupText : undefined}>
      {state === 'done' ? (
        <>
          <Alert kind="success">{doneText[kind]}</Alert>
          <Link href="/login/" className="btn-primary mt-6 w-full">{dict.nav.login}</Link>
        </>
      ) : kind === 'verify' || kind === 'confirmEmail' ? (
        state === 'error' ? (
          <Alert>{error}</Alert>
        ) : (
          <p className="flex items-center gap-2 text-slate-600"><Spinner className="h-4 w-4" />{dict.auth2.verifying}</p>
        )
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <div>
            <label className="label" htmlFor="pw">{dict.security.newPassword}</label>
            <input id="pw" type="password" className="input" required minLength={10} maxLength={128} autoComplete="new-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
            <p id="pw-hint" className="hint">{dict.auth.passwordHint}</p>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={state === 'busy'}>
            {state === 'busy' && <Spinner className="h-4 w-4 text-white" />}
            {kind === 'reset' ? dict.auth2.resetSubmit : dict.common.save}
          </button>
          {kind === 'reset' && error && <Link href="/forgot-password/" className="block text-center text-sm underline">{dict.auth2.forgotTitle}</Link>}
        </form>
      )}
    </AuthCard>
  );
}

export default function TokenPage({ kind }: { kind: Kind }) {
  return (
    <Suspense fallback={<PageLoader />}>
      <TokenView kind={kind} />
    </Suspense>
  );
}
