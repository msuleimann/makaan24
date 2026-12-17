'use client';

import Link from 'next/link';
import { useI18n } from '@/i18n';

export default function AboutPage() {
  const { dict } = useI18n();
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-3xl font-bold">{dict.about.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-700 dark:text-slate-300">{dict.about.text}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/search/" className="btn-primary">{dict.nav.search}</Link>
        <Link href="/listings/new/" className="btn-secondary">{dict.nav.add}</Link>
      </div>
    </div>
  );
}
