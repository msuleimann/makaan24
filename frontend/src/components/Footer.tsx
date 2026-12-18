'use client';

import Link from 'next/link';
import { useI18n } from '@/i18n';
import { FiMoon, FiSun } from 'react-icons/fi';
import { useDataSaver } from '@/lib/data-saver';
import { useTheme } from '@/lib/theme';
import LanguageSwitcher from './LanguageSwitcher';

export default function Footer() {
  const { dict, fmt } = useI18n();
  const { dark, toggle } = useTheme();
  const { saver, setSaver } = useDataSaver();
  const links = [
    { href: '/impressum/', label: dict.nav2.imprint },
    { href: '/datenschutz/', label: dict.nav2.privacy },
    { href: '/agb/', label: dict.nav2.terms },
    { href: '/inseratsregeln/', label: dict.nav2.policy },
    { href: '/barrierefreiheit/', label: dict.nav2.accessibility },
    { href: '/melden/', label: dict.nav2.report },
    { href: '/kontakt/', label: dict.nav2.contact },
    { href: '/about/', label: dict.nav.about },
  ];
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-100 pb-24 pt-10 dark:border-slate-800 dark:bg-slate-900 md:pb-10">
      <div className="container-page flex flex-col gap-6 text-sm text-slate-600 dark:text-slate-400">
        <nav aria-label={dict.nav2.more} className="flex flex-wrap gap-x-5">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-[44px] items-center underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p>{fmt(dict.footer.rights, { year: new Date().getFullYear() })}</p>
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher />
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-1" title={dict.ux.saver.hint}>
              <input type="checkbox" className="h-5 w-5 rounded border-slate-300 text-brand-600" checked={saver} onChange={(e) => setSaver(e.target.checked)} />
              <span>{dict.ux.saver.label}</span>
            </label>
            <button type="button" onClick={toggle} className="btn-ghost !min-h-[44px] min-w-[44px] !px-2.5" aria-label={dict.nav.darkMode} aria-pressed={dark}>
              {dark ? <FiSun className="h-5 w-5" aria-hidden /> : <FiMoon className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
