'use client';

import { FormEvent, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { REPORT_CATEGORIES } from '@/lib/types';
import { Alert, Spinner } from './States';

/** Notice form (DSA Art. 16): works without an account and returns a reference code. */
export default function ReportForm({ targetType, targetId }: { targetType: 'LISTING' | 'USER' | 'MESSAGE'; targetId: string }) {
  const { dict, fmt } = useI18n();
  const { user } = useAuth();
  const [form, setForm] = useState({ category: 'fraud', explanation: '', reporterName: '', reporterEmail: '', goodFaith: false });
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.report({
        targetType,
        targetId,
        category: form.category,
        explanation: form.explanation.trim(),
        reporterName: form.reporterName.trim() || undefined,
        reporterEmail: form.reporterEmail.trim() || undefined,
        goodFaith: form.goodFaith,
      });
      setCode(res.trackingCode);
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setBusy(false);
    }
  };

  if (code) return <Alert kind="success">{fmt(dict.report.done, { code })}</Alert>;

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-400">{dict.report.intro}</p>
      {error && <Alert>{error}</Alert>}
      <div>
        <label className="label" htmlFor="r-cat">{dict.report.category}</label>
        <select id="r-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {REPORT_CATEGORIES.map((c) => <option key={c} value={c}>{dict.report.categories[c]}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="r-exp">{dict.report.explanation}</label>
        <textarea id="r-exp" className="input min-h-[110px]" required minLength={10} maxLength={3000} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} aria-describedby="r-exp-hint" dir="auto" />
        <p id="r-exp-hint" className="hint">{dict.report.explanationHint}</p>
      </div>
      {!user && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="r-name">{dict.report.name} <span className="font-normal text-slate-500">({dict.common.optional})</span></label>
            <input id="r-name" className="input" maxLength={120} autoComplete="name" value={form.reporterName} onChange={(e) => setForm({ ...form, reporterName: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="r-mail">{dict.report.email} <span className="font-normal text-slate-500">({dict.common.optional})</span></label>
            <input id="r-mail" type="email" className="input" maxLength={254} autoComplete="email" dir="ltr" value={form.reporterEmail} onChange={(e) => setForm({ ...form, reporterEmail: e.target.value })} />
          </div>
        </div>
      )}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 h-5 w-5 rounded border-slate-300" required checked={form.goodFaith} onChange={(e) => setForm({ ...form, goodFaith: e.target.checked })} />
        <span>{dict.report.goodFaith}</span>
      </label>
      <button type="submit" className="btn-primary w-full" disabled={busy}>
        {busy && <Spinner className="h-4 w-4 text-white" />}
        {dict.report.submit}
      </button>
    </form>
  );
}
