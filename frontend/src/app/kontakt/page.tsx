'use client';

import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { Alert, PageLoader, Spinner } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';

function Contact() {
  const { dict } = useI18n();
  const { user } = useAuth();
  const topic = useSearchParams().get('topic') ?? 'SUPPORT';
  const [form, setForm] = useState({ topic, name: '', email: user?.email ?? '', message: '', website: '' });
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'busy') return;
    setState('busy');
    setError(null);
    try {
      await api.contact({ topic: form.topic, name: form.name.trim() || undefined, email: form.email.trim(), message: form.message.trim(), website: form.website || undefined });
      setState('done');
    } catch (err) {
      setError(errorMessage(err, dict));
      setState('idle');
    }
  };

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-3xl font-bold">{dict.contact.title}</h1>
      <p className="mt-2 text-slate-700 dark:text-slate-300">{dict.contact.intro}</p>
      {state === 'done' ? <div className="mt-6"><Alert kind="success">{dict.contact.done}</Alert></div> : (
        <form onSubmit={submit} className="card mt-6 space-y-4 p-5 sm:p-6">
          {error && <Alert>{error}</Alert>}
          <div>
            <label className="label" htmlFor="c-topic">{dict.contact.topic}</label>
            <select id="c-topic" className="input" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
              {Object.entries(dict.contact.topics).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="c-name">{dict.contact.name}</label><input id="c-name" className="input" maxLength={120} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="label" htmlFor="c-email">{dict.contact.email}</label><input id="c-email" type="email" required className="input" dir="ltr" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          </div>
          <div><label className="label" htmlFor="c-msg">{dict.contact.message}</label><textarea id="c-msg" required minLength={10} maxLength={5000} className="input min-h-[150px]" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} dir="auto" /></div>
          <div className="hidden" aria-hidden><label htmlFor="c-web">Website</label><input id="c-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
          <button type="submit" className="btn-primary" disabled={state === 'busy'}>{state === 'busy' && <Spinner className="h-4 w-4 text-white" />}{dict.contact.send}</button>
        </form>
      )}
    </div>
  );
}

export default function KontaktPage() {
  return <Suspense fallback={<PageLoader />}><Contact /></Suspense>;
}
