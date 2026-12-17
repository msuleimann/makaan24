'use client';

import Link from 'next/link';
import { useI18n } from '@/i18n';

export default function NotFound() {
  const { dict } = useI18n();
  return (
    <div className="container-page flex min-h-[50vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <p className="text-6xl font-bold text-brand-600 dark:text-brand-300">404</p>
      <h1 className="text-2xl font-bold">{dict.errors.notFoundTitle}</h1>
      <p className="text-slate-600 dark:text-slate-400">{dict.errors.notFoundText}</p>
      <Link href="/" className="btn-primary">{dict.nav.home}</Link>
    </div>
  );
}
