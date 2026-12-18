'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import ImageManager from '@/components/ImageManager';
import ListingActions from '@/components/ListingActions';
import ListingForm from '@/components/ListingForm';
import RequireAuth from '@/components/RequireAuth';
import { Alert, ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { listingHref } from '@/lib/platform';
import type { Property } from '@/lib/types';

function EditView() {
  const { dict } = useI18n();
  const params = useSearchParams();
  const id = params.get('id') || '';
  const [property, setProperty] = useState<Property | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!/^[0-9a-f-]{36}$/.test(id)) return setError(new Error('bad id'));
    api.getProperty(id).then((p) => (p.canEdit ? setProperty(p) : setError(new Error('forbidden')))).catch(setError);
  }, [id]);

  if (error) return <div className="container-page py-10"><ErrorState message={errorMessage(error, dict) === dict.errors.generic ? dict.property.notFound : errorMessage(error, dict)} /></div>;
  if (!property) return <PageLoader />;

  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">{dict.form.editTitle}</h1>
        {property.status === 'PUBLISHED' && <Link href={listingHref(property.id)} className="btn-ghost">{dict.mine.view}</Link>}
      </div>
      {params.get('new') === '1' && <Alert kind="success">{dict.form.created}</Alert>}
      <section className="card p-5 sm:p-6" aria-labelledby="photos">
        <h2 id="photos" className="text-lg">{dict.ux.wizard.photosStep}</h2>
        <p className="hint mb-4">{dict.ux.wizard.photosHint}</p>
        <ImageManager propertyId={property.id} images={property.images} onChange={(images) => setProperty({ ...property, images })} />
      </section>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6" aria-labelledby="preview">
        <div>
          <h2 id="preview" className="text-lg">{dict.ux.wizard.preview}</h2>
          <p className="hint">{dict.ux.wizard.previewHint}</p>
        </div>
        <Link href={`/property/?id=${property.id}`} className="btn-secondary">{dict.ux.wizard.preview}</Link>
      </section>
      <ListingActions property={property} onChange={setProperty} />
      <ListingForm property={property} onSaved={setProperty} />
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
