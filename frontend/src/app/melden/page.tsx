'use client';

import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import LegalPage from '@/components/LegalPage';
import ReportForm from '@/components/ReportForm';
import { Alert, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

function Report() {
  const { dict } = useI18n();
  const listing = useSearchParams().get('listing') ?? '';
  const [targetId, setTargetId] = useState(listing);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<Awaited<ReturnType<typeof api.reportStatus>> | null | 'notfound'>(null);

  const check = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(await api.reportStatus(code.trim()).catch(() => 'notfound' as const));
  };

  const uuid = /^[0-9a-f-]{36}$/i.test(targetId.trim()) ? targetId.trim() : (targetId.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0] ?? '');

  return (
    <LegalPage doc="dsa">
      <section className="card mt-10 space-y-4 p-5 sm:p-6">
        <h2 className="text-xl font-bold">{dict.report.title}</h2>
        <div>
          <label className="label" htmlFor="rp-target">URL / ID</label>
          <input id="rp-target" className="input" dir="ltr" value={targetId} onChange={(e) => setTargetId(e.target.value)} placeholder="https://…/l/…" />
        </div>
        {uuid && <ReportForm key={uuid} targetType="LISTING" targetId={uuid} />}
      </section>
      <section className="card mt-6 space-y-3 p-5 sm:p-6">
        <h2 className="text-xl font-bold">{dict.report.statusTitle}</h2>
        <form onSubmit={check} className="flex gap-2">
          <label htmlFor="rp-code" className="sr-only">{dict.report.code}</label>
          <input id="rp-code" className="input max-w-xs uppercase" dir="ltr" maxLength={12} placeholder={dict.report.code} value={code} onChange={(e) => setCode(e.target.value)} required />
          <button type="submit" className="btn-secondary">{dict.report.check}</button>
        </form>
        {status === 'notfound' && <Alert>{dict.errors.notFoundText}</Alert>}
        {status && status !== 'notfound' && (
          <dl className="space-y-1 text-sm" role="status">
            <div><dt className="inline font-semibold">{dict.admin.status}: </dt><dd className="inline">{dict.report.statuses[status.status] ?? status.status}</dd></div>
            {status.decisionReason && <div><dt className="inline font-semibold">{dict.report.reason}: </dt><dd className="inline" dir="auto">{status.decisionReason}</dd></div>}
            <div className="text-slate-600 dark:text-slate-400">{formatDate(status.createdAt, dict.meta.locale)}</div>
          </dl>
        )}
      </section>
    </LegalPage>
  );
}

export default function MeldenPage() {
  return <Suspense fallback={<PageLoader />}><Report /></Suspense>;
}
