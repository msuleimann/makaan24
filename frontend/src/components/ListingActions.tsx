'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { ListingAction, Property } from '@/lib/types';
import { Alert, Spinner } from './States';

const AVAILABLE: Record<string, ListingAction[]> = {
  DRAFT: ['submit', 'archive'],
  REJECTED: ['submit', 'archive'],
  PENDING_REVIEW: [],
  PUBLISHED: ['pause', 'renew', 'archive'],
  PAUSED: ['resume', 'archive'],
  EXPIRED: ['renew', 'archive'],
  SOLD: ['archive'],
  RENTED: ['archive'],
  ARCHIVED: [],
};

/** Status, help text and the lifecycle actions available to the advertiser. */
export default function ListingActions({ property, onChange, compact = false }: { property: Property; onChange: (p: Property) => void; compact?: boolean }) {
  const { dict, fmt } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const actions = [...(AVAILABLE[property.status] ?? [])];
  if (property.status === 'PUBLISHED' || property.status === 'PAUSED') actions.splice(1, 0, property.purpose === 'RENT' ? 'markRented' : 'markSold');

  const run = async (action: ListingAction) => {
    if (busy) return;
    setBusy(action);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.transition(property.id, action);
      onChange(updated);
      if (action === 'submit') setNotice(updated.status === 'PUBLISHED' ? dict.listing2.published : dict.listing2.submitted);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INCOMPLETE' && err.details) {
        const labels: Record<string, string> = {
          images: dict.form.photos,
          serviceCharges: dict.listing2.serviceCharges,
          deposit: dict.listing2.deposit,
          commission: dict.listing2.commission,
          energyCertificateType: dict.listing2.energyType,
          energyValue: dict.listing2.energyValue,
          energyValueElectricity: dict.listing2.energyValueElectricity,
          energyCarrier: dict.listing2.energyCarrier,
          constructionYear: dict.listing2.constructionYear,
        };
        setError(`${dict.listing2.incomplete} ${err.details.map((m) => labels[m] ?? m).join(', ')}`);
      } else setError(errorMessage(err, dict));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'card space-y-3 p-5'}>
      {!compact && (
        <>
          <p className="font-semibold">{dict.statuses[property.status]}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{fmt(dict.listing2.statusHelp[property.status] ?? '', { reason: property.statusReason ?? '' })}</p>
          {property.status === 'PUBLISHED' && property.expiresAt && <p className="text-sm">{fmt(dict.listing2.expiresOn, { date: formatDate(property.expiresAt, dict.meta.locale) })}</p>}
          {property.status === 'DRAFT' && <p className="hint">{dict.listing2.submitHint}</p>}
        </>
      )}
      {error && <Alert>{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <button key={a} type="button" onClick={() => run(a)} disabled={!!busy} className={a === 'submit' || a === 'renew' || a === 'resume' ? 'btn-primary !min-h-[36px] !py-1.5' : 'btn-secondary !min-h-[36px] !py-1.5'}>
            {busy === a && <Spinner className="h-4 w-4" />}
            {dict.listing2.actions[a]}
          </button>
        ))}
        {property.status === 'REJECTED' && <Link href={`/account/appeals/?listing=${property.id}`} className="btn-ghost !min-h-[36px] !py-1.5">{dict.listing2.appeal}</Link>}
      </div>
    </div>
  );
}
