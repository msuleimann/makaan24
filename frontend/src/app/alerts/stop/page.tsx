'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Alert, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

/**
 * Target of the "stop alerts" link in alert mails. Works without login (signed link) and only acts
 * after a click, so mail scanners that open links do not switch alerts off.
 */
function StopAlerts() {
  const { dict, fmt } = useI18n();
  const t = dict.ux.alerts;
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  const sig = params.get('sig') ?? '';
  const [state, setState] = useState<{ kind: 'idle' | 'busy' } | { kind: 'done'; name: string } | { kind: 'invalid' } | { kind: 'error'; message: string }>({ kind: 'idle' });
  const valid = /^[0-9a-f-]{36}$/.test(id) && /^[A-Za-z0-9_-]{20,}$/.test(sig);

  const stop = async () => {
    setState({ kind: 'busy' });
    try {
      const r = await api.stopAlerts(id, sig);
      setState({ kind: 'done', name: r.name });
    } catch (e) {
      setState(e instanceof ApiError && e.status === 404 ? { kind: 'invalid' } : { kind: 'error', message: errorMessage(e, dict) });
    }
  };

  return (
    <div className="container-page max-w-xl py-12">
      <h1 className="text-2xl sm:text-3xl">{t.title}</h1>
      <div className="mt-6 space-y-4">
        {!valid || state.kind === 'invalid' ? (
          <Alert kind="info">{t.invalid}</Alert>
        ) : state.kind === 'done' ? (
          <Alert kind="success">{fmt(t.done, { name: state.name })}</Alert>
        ) : (
          <>
            {state.kind === 'error' && <Alert>{state.message}</Alert>}
            <p>{t.confirmText}</p>
            <button type="button" className="btn-primary" onClick={stop} disabled={state.kind === 'busy'}>{t.button}</button>
          </>
        )}
        <p><Link className="link" href="/account/searches/">{dict.nav2.searches}</Link></p>
      </div>
    </div>
  );
}

export default function StopAlertsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StopAlerts />
    </Suspense>
  );
}
