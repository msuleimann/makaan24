'use client';

import Link from 'next/link';
import { useI18n } from '@/i18n';
import LanguageSwitcher from './LanguageSwitcher';

export default function Footer() {
  const { dict, fmt } = useI18n();
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white pb-24 pt-10 dark:border-slate-800 dark:bg-slate-950 md:pb-10">
      <div className="container-page flex flex-col gap-6 text-sm text-slate-600 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <p>{fmt(dict.footer.rights, { year: new Date().getFullYear() })}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/about/" className="hover:text-slate-900 dark:hover:text-white">{dict.nav.about}</Link>
          <Link href="/legal/" className="hover:text-slate-900 dark:hover:text-white">{dict.nav.legal}</Link>
          <LanguageSwitcher />
        </div>
      </div>
    </footer>
  );
}
