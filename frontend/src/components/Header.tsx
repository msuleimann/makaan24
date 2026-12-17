'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FiMoon, FiPlus, FiSun, FiUser } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import LanguageSwitcher from './LanguageSwitcher';
import Logo from './Logo';

export default function Header() {
  const { dict } = useI18n();
  const { user } = useAuth();
  const { dark, toggle } = useTheme();
  const pathname = usePathname();

  const nav = [
    { href: '/', label: dict.nav.home },
    { href: '/search/', label: dict.nav.search },
    ...(user ? [{ href: '/my-listings/', label: dict.nav.myListings }] : []),
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-8">
          <Logo label={dict.common.appName} />
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href.replace(/\/$/, ''));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          <button type="button" onClick={toggle} className="btn-ghost !min-h-[40px] !px-2.5" aria-label={dict.nav.darkMode}>
            {dark ? <FiSun className="h-5 w-5" /> : <FiMoon className="h-5 w-5" />}
          </button>
          <Link href="/listings/new/" className="btn-primary hidden sm:inline-flex">
            <FiPlus className="h-4 w-4" />
            {dict.nav.add}
          </Link>
          {user ? (
            <Link href="/account/" className="btn-ghost hidden !px-2.5 md:inline-flex" aria-label={dict.nav.account}>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                {user.name.trim().charAt(0).toUpperCase()}
              </span>
            </Link>
          ) : (
            <Link href="/login/" className="btn-secondary hidden md:inline-flex">
              <FiUser className="h-4 w-4" />
              {dict.nav.login}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
