'use client';

import { useEffect, useState } from 'react';
import PropertyCard from '@/components/PropertyCard';
import RequireAuth from '@/components/RequireAuth';
import { EmptyState, ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Property } from '@/lib/types';

function Favorites() {
  const { dict } = useI18n();
  const [items, setItems] = useState<Property[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    api.favorites().then(setItems).catch(setError);
  }, []);
  if (error) return <div className="container-page py-10"><ErrorState message={errorMessage(error, dict)} /></div>;
  if (!items) return <PageLoader />;
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{dict.favorites.title}</h1>
      {items.length === 0 ? <EmptyState title={dict.favorites.empty} action={{ href: '/search/', label: dict.nav.search }} /> : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <PropertyCard key={p.id} property={p} />)}</div>
      )}
    </div>
  );
}

export default function FavoritesPage() {
  return <RequireAuth><Favorites /></RequireAuth>;
}
