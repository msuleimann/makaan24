'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import ListingForm from '@/components/ListingForm';
import RequireAuth from '@/components/RequireAuth';
import { Alert, ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import type { Property } from '@/lib/types';

function EditView() {
  const { dict } = useI18n();
  const { user } = useAuth();
  const params = useSearchParams();
  const id = params.get('id') || '';
  const [property, setProperty] = useState<Property | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!id) return setError(new Error('missing id'));
    api.getProperty(id).then(setProperty).catch(setError);
  }, [id]);

  if (error) return <div className="container-page py-10"><ErrorState message={id ? errorMessage(error, dict) : dict.property.notFound} /></div>;
  if (!property) return <PageLoader />;
  if (user && property.userId !== user.id && user.role !== 'ADMIN') {
    return <div className="container-page py-10"><ErrorState message={dict.property.notFound} /></div>;
  }

  return (
    <div className="container-page max-w-3xl py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.form.editTitle}</h1>
        <Link href={`/property/?id=${property.id}`} className="btn-secondary">{dict.mine.view}</Link>
      </div>
      {params.get('photos') === 'failed' && <div className="mb-4"><Alert>{dict.errors.network}</Alert></div>}
      <ListingForm property={property} />
    </div>
  );
}

export default function EditListingPage() {
  return (
    <RequireAuth>
      <Suspense fallback={<PageLoader />}>
        <EditView />
      </Suspense>
    </RequireAuth>
  );
}
