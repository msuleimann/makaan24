'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FiHeart, FiHome, FiMessageSquare, FiPlusCircle, FiSearch, FiUser } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';

/** App-style navigation on small screens (and inside the mobile app). */
export default function BottomNav() {
  const { dict } = useI18n();
  const { user } = useAuth();
  const pathname = usePathname() || '/';
  const items = [
    { href: '/', label: dict.nav.home, icon: FiHome },
    { href: '/search/', label: dict.nav.search, icon: FiSearch },
    { href: '/listings/new/', label: dict.nav.add, icon: FiPlusCircle },
    user ? { href: '/messages/', label: dict.nav2.messages, icon: FiMessageSquare } : { href: '/favorites/', label: dict.nav2.favorites, icon: FiHeart },
    { href: user ? '/account/' : '/login/', label: user ? dict.nav.account : dict.nav.login, icon: FiUser },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-slate-50/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95 md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="App">
      <ul className="grid h-[var(--bottom-nav-h)] grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href.replace(/\/$/, ''));
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? 'text-brand-600 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'}`}>
                <Icon className="h-5 w-5" aria-hidden />
                <span className="max-w-full truncate px-1">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
