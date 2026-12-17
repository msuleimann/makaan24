'use client';

import { Suspense } from 'react';
import AuthForm from '@/components/AuthForm';
import { PageLoader } from '@/components/States';

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
