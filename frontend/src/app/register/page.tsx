'use client';

import { Suspense } from 'react';
import AuthForm from '@/components/AuthForm';
import { PageLoader } from '@/components/States';

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
