'use client';

import { useEffect, useState } from 'react';
import { PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import type { PublicConfig } from '@/lib/types';

const LABELS = {
  de: { title: 'Impressum', law: 'Angaben gemäß § 5 DDG', rep: 'Vertreten durch', contact: 'Kontakt', register: 'Registereintrag', vat: 'Umsatzsteuer-ID', missing: 'Pflichtangaben fehlen. Ein öffentlicher Start ist blockiert, bis der Betreiber Name, ladungsfähige Anschrift und E-Mail hinterlegt hat (Server-Variablen OPERATOR_*).', content: 'Verantwortlich für Inserate sind die jeweiligen Inserenten. Gewerbliche Anbieter nennen ihre Anbieterkennzeichnung im Inserat.' },
  en: { title: 'Imprint', law: 'Information under § 5 DDG (German Digital Services Act)', rep: 'Represented by', contact: 'Contact', register: 'Register entry', vat: 'VAT ID', missing: 'Mandatory information is missing. A public launch is blocked until the operator has provided name, address for service and email (server variables OPERATOR_*).', content: 'Advertisers are responsible for their listings. Commercial advertisers state their provider information in the listing.' },
  ar: { title: 'البيانات القانونية (Impressum)', law: 'بيانات وفق المادة 5 من قانون الخدمات الرقمية الألماني (DDG)', rep: 'الممثل القانوني', contact: 'التواصل', register: 'القيد في السجل', vat: 'الرقم الضريبي', missing: 'البيانات الإلزامية ناقصة. الإطلاق العام محظور حتى يضيف المشغّل الاسم والعنوان الكامل والبريد الإلكتروني (متغيرات الخادم OPERATOR_*).', content: 'المعلنون مسؤولون عن إعلاناتهم. يذكر المعلنون التجاريون بياناتهم القانونية في الإعلان.' },
};

export default function ImpressumPage() {
  const { locale } = useI18n();
  const t = LABELS[locale];
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.config().then(setConfig).catch(() => setFailed(true));
  }, []);
  if (!config && !failed) return <PageLoader />;
  const o = config?.operator ?? {};
  return (
    <article className="container-page max-w-3xl py-10">
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.law}</p>
      {!config?.operatorComplete && <p className="mt-6 rounded-xl border border-danger-300 bg-danger-50 p-4 text-sm text-danger-600 dark:border-slate-700 dark:bg-slate-900 dark:text-danger-300" role="alert">{t.missing}</p>}
      <dl className="mt-8 space-y-4" dir="ltr">
        {o.name && <div><dd className="text-lg font-semibold">{o.name}</dd>{o.address && <dd className="whitespace-pre-line">{o.address}</dd>}</div>}
        {o.representative && <div><dt className="text-sm text-slate-600 dark:text-slate-400">{t.rep}</dt><dd>{o.representative}</dd></div>}
        {(o.email || o.phone) && <div><dt className="text-sm text-slate-600 dark:text-slate-400">{t.contact}</dt>{o.email && <dd><a className="underline" href={`mailto:${o.email}`}>{o.email}</a></dd>}{o.phone && <dd>{o.phone}</dd>}</div>}
        {o.register && <div><dt className="text-sm text-slate-600 dark:text-slate-400">{t.register}</dt><dd>{o.register}</dd></div>}
        {o.vatId && <div><dt className="text-sm text-slate-600 dark:text-slate-400">{t.vat}</dt><dd>{o.vatId}</dd></div>}
      </dl>
      <p className="mt-8 text-sm text-slate-700 dark:text-slate-300">{t.content}</p>
    </article>
  );
}
