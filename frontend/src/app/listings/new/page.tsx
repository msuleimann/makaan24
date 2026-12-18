'use client';

import ListingForm from '@/components/ListingForm';
import RequireAuth from '@/components/RequireAuth';
import { useI18n } from '@/i18n';

export default function NewListingPage() {
  const { dict } = useI18n();
  return (
    <RequireAuth>
      <div className="container-page max-w-3xl py-8">
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{dict.form.newTitle}</h1>
        <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">{dict.listing2.stepDetailsFirst}</p>
        <ListingForm />
      </div>
    </RequireAuth>
  );
}
