'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { FiAlertCircle, FiInbox } from 'react-icons/fi';
import { useI18n } from '@/i18n';

export function Spinner({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg className={`animate-spin text-brand-600 dark:text-brand-300 ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".2" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function PageLoader() {
  const { dict } = useI18n();
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <Spinner className="h-8 w-8" />
      <span className="sr-only">{dict.common.loading}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { dict } = useI18n();
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <FiAlertCircle className="h-10 w-10 text-danger-600" aria-hidden />
      <p className="max-w-md text-slate-700 dark:text-slate-300">{message}</p>
      {onRetry && (
        <button type="button" className="btn-secondary" onClick={onRetry}>
          {dict.common.retry}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center dark:border-slate-700">
      <FiInbox className="h-10 w-10 text-slate-400" aria-hidden />
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">{text}</p>}
      {action && (
        <Link href={action.href} className="btn-primary mt-2">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const styles = {
    error: 'border-danger-300 bg-danger-50 text-danger-600 dark:border-slate-700 dark:bg-slate-900 dark:text-danger-300',
    success: 'border-success-300 bg-success-50 text-success-600 dark:border-slate-700 dark:bg-slate-900 dark:text-success-300',
    info: 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
  }[kind];
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}
