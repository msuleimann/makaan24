'use client';

import { FormEvent, useState } from 'react';
import { AuthCard } from '@/components/AuthForm';
import { Alert, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

export default function ForgotPasswordPage() {
  const { dict } = useI18n();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'busy') return;
    setState('busy');
    setError(null);
    try {
      await api.forgotPassword(email.trim());
      setState('done');
    } catch (err) {
      setError(errorMessage(err, dict));
      setState('idle');
    }
  };

  return (
    <AuthCard title={dict.auth2.forgotTitle} subtitle={dict.auth2.forgotText}>
      {state === 'done' ? (
        <Alert kind="success">{dict.auth2.forgotDone}</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <div>
            <label className="label" htmlFor="email">{dict.auth.email}</label>
            <input id="email" type="email" className="input" required autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={state === 'busy'}>
            {state === 'busy' && <Spinner className="h-4 w-4 text-white" />}
            {dict.auth2.forgotSubmit}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
