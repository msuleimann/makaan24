'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import PropertyView from '@/components/PropertyView';
import { ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import type { Property } from '@/lib/types';

/** Client-rendered listing page used inside the mobile app and as a fallback on static hosting. */
function View() {
  const { dict } = useI18n();
  const { ready } = useAuth();
  const id = useSearchParams().get('id') || '';
  const [property, setProperty] = useState<Property | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    if (!/^[0-9a-f-]{36}$/.test(id)) return setError(new Error('bad id'));
    api.getProperty(id).then(setProperty).catch(setError);
  }, [id]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  useEffect(() => {
    if (property) document.title = `${property.title} · Makaan24`;
  }, [property]);

  if (error) return <div className="container-page py-10"><ErrorState message={errorMessage(error, dict) === dict.errors.generic ? dict.property.notFound : errorMessage(error, dict)} onRetry={load} /></div>;
  if (!property) return <PageLoader />;
  return <PropertyView initial={property} />;
}

export default function PropertyPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <View />
    </Suspense>
  );
}
