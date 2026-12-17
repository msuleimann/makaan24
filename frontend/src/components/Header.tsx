'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { FiBell, FiHeart, FiLogOut, FiMessageSquare, FiMoon, FiPlus, FiSettings, FiShield, FiSun, FiUser } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { isStaff, useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import LanguageSwitcher from './LanguageSwitcher';
import Logo from './Logo';
import MarketSelect from './MarketSelect';

export default function Header() {
  const { dict } = useI18n();
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return setUnread(0);
    api.notifications().then((n) => setUnread(n.unreadCount)).catch(() => {});
  }, [user, pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  useEffect(() => setOpen(false), [pathname]);

  const nav = [
    { href: '/', label: dict.nav.home },
    { href: '/search/', label: dict.nav.search },
    ...(user ? [{ href: '/my-listings/', label: dict.nav.myListings }] : []),
  ];
  const menuItems = user
    ? [
        { href: '/favorites/', label: dict.nav2.favorites, icon: FiHeart },
        { href: '/messages/', label: dict.nav2.messages, icon: FiMessageSquare },
        { href: '/notifications/', label: dict.nav2.notifications, icon: FiBell, badge: unread },
        { href: '/account/', label: dict.nav.account, icon: FiUser },
        { href: '/account/security/', label: dict.nav2.security, icon: FiSettings },
        ...(isStaff(user) ? [{ href: '/admin/', label: dict.nav2.admin, icon: FiShield }] : []),
      ]
    : [];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-slate-50/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 dark:focus:bg-slate-900">
        {dict.nav2.skip}
      </a>
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-6">
          <Logo label={dict.common.appName} />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {nav.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href.replace(/\/$/, ''));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? 'text-brand-600 underline decoration-2 underline-offset-[10px] dark:text-brand-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <MarketSelect className="max-w-[9.5rem]" />
          <LanguageSwitcher compact />
          <button type="button" onClick={toggle} className="btn-ghost hidden !min-h-[44px] min-w-[44px] !px-2.5 sm:inline-flex" aria-label={dict.nav.darkMode} aria-pressed={dark}>
            {dark ? <FiSun className="h-5 w-5" aria-hidden /> : <FiMoon className="h-5 w-5" aria-hidden />}
          </button>
          <Link href="/listings/new/" className="btn-primary hidden sm:inline-flex">
            <FiPlus className="h-4 w-4" aria-hidden />
            {dict.nav.add}
          </Link>
          {user ? (
            <div className="relative" ref={menu}>
              <button type="button" className="btn-ghost relative !px-2" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label={dict.nav.account}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white dark:bg-brand-300 dark:text-slate-950" aria-hidden>
                  {user.name.trim().charAt(0).toUpperCase()}
                </span>
                {unread > 0 && <span className="absolute end-0 top-0 h-2.5 w-2.5 rounded-full bg-danger-600 ring-2 ring-white dark:ring-slate-950" aria-hidden />}
              </button>
              {open && (
                <div role="menu" className="card absolute end-0 mt-2 w-64 overflow-hidden p-1.5 shadow-pop">
                  <p className="truncate px-3 py-2 text-xs text-slate-500" dir="ltr">{user.email}</p>
                  {menuItems.map(({ href, label, icon: Icon, badge }) => (
                    <Link key={href} href={href} role="menuitem" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Icon className="h-4 w-4 text-slate-500" aria-hidden />
                      <span className="flex-1">{label}</span>
                      {!!badge && <span className="rounded-full bg-danger-600 px-1.5 text-xs font-bold text-white">{badge}</span>}
                    </Link>
                  ))}
                  <button type="button" role="menuitem" onClick={() => logout()} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm text-danger-600 hover:bg-danger-50 dark:text-danger-300 dark:hover:bg-slate-800">
                    <FiLogOut className="h-4 w-4" aria-hidden />
                    {dict.nav.logout}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login/" className="btn-ghost hidden md:inline-flex">
              <FiUser className="h-4 w-4" aria-hidden />
              {dict.nav.login}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
