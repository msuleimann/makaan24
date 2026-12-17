'use client';

import { useI18n } from '@/i18n';

/**
 * Imprint and privacy policy.
 * IMPORTANT: Before going live in Germany, replace the placeholder with the real provider details
 * (name, address, contact, register entry, VAT id if any) and have the privacy policy reviewed.
 */
export default function LegalPage() {
  const { dict } = useI18n();
  return (
    <div className="container-page max-w-3xl space-y-8 py-10">
      <h1 className="text-3xl font-bold">{dict.legal.title}</h1>
      <section className="card p-6">
        <h2 className="text-xl font-bold">{dict.legal.imprint}</h2>
        <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {dict.legal.placeholder}
        </p>
      </section>
      <section className="card p-6">
        <h2 className="text-xl font-bold">{dict.legal.privacy}</h2>
        <p className="mt-3 leading-relaxed text-slate-700 dark:text-slate-300">{dict.legal.privacyText}</p>
      </section>
    </div>
  );
}
