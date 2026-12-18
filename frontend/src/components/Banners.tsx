'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { PublicConfig } from '@/lib/types';

/** Environment, launch and email-verification banners. */
export default function Banners() {
  const { dict } = useI18n();
  const { user } = useAuth();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
  }, []);

  return (
    <>
      {config && config.environment !== 'production' && config.environment !== 'development' && (
        <div className="bg-warning-300 px-4 py-1.5 text-center text-xs font-semibold text-slate-900" role="status">{dict.launch.stagingBanner}</div>
      )}
      {config && !config.operatorComplete && config.environment !== 'development' && (
        <div className="bg-slate-800 px-4 py-1.5 text-center text-xs text-white" role="status">{dict.launch.previewBanner}</div>
      )}
      {user && !user.emailVerifiedAt && (
        <div className="border-b border-warning-300 bg-warning-50 px-4 py-2 text-center text-sm text-warning-600 dark:border-slate-700 dark:bg-slate-900 dark:text-warning-300" role="status">
          {dict.auth2.notVerifiedBanner}{' '}
          {sent ? (
            <span>{dict.auth2.resendDone}</span>
          ) : (
            <button type="button" className="font-semibold underline" onClick={() => api.resendVerification(user.email).finally(() => setSent(true))}>
              {dict.auth2.resend}
            </button>
          )}
        </div>
      )}
      {user && (user.role === 'ADMIN' || user.role === 'MODERATOR') && !user.mfaEnabled && (
        <div className="bg-danger-600 px-4 py-2 text-center text-sm text-white" role="alert">
          {dict.security.mfaRequiredStaff}{' '}
          <Link href="/account/security/" className="font-semibold underline">{dict.admin.enableMfa}</Link>
        </div>
      )}
    </>
  );
}
