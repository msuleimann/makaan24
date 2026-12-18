'use client';

import { ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { LEGAL, type LegalKey } from '@/legal';

/** Renders a legal document in the current language; German is linked as the binding version. */
export default function LegalPage({ doc, children }: { doc: LegalKey; children?: ReactNode }) {
  const { locale } = useI18n();
  const d = LEGAL[locale][doc];
  return (
    <article className="container-page max-w-3xl py-10">
      <h1 className="text-3xl font-bold">{d.title}</h1>
      <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">{d.draft}</p>
      <div className="mt-8 space-y-8">
        {d.sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-xl font-bold">{s.h}</h2>
            {s.p.map((p, i) => <p key={i} className="mt-3 leading-relaxed text-slate-700 dark:text-slate-300">{p}</p>)}
          </section>
        ))}
      </div>
      {children}
    </article>
  );
}
