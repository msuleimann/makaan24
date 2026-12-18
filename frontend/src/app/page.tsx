'use client';

// Static app build: data loads in the browser. The web build uses page.web.tsx (data from the server).
import HomePage from '@/components/HomeView';

export default function Home() {
  return <HomePage />;
}
