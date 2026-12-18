'use client';

// Static app build: results load in the browser. The web build uses page.web.tsx (first page from the server).
import SearchPage from '@/components/SearchView';

export default function Search() {
  return <SearchPage />;
}
