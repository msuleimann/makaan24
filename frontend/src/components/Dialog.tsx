'use client';

import { ReactNode, useEffect, useRef } from 'react';
import { FiX } from 'react-icons/fi';
import { useI18n } from '@/i18n';

/** Accessible modal dialog based on the native <dialog> element (focus trap and Escape built in). */
export default function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { dict } = useI18n();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="w-[min(100%-2rem,32rem)] rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-black/50 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <h2 id="dialog-title" className="text-lg font-bold">{title}</h2>
        <button type="button" className="btn-ghost !min-h-[44px] !px-2" onClick={onClose} aria-label={dict.common.close}>
          <FiX className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}
