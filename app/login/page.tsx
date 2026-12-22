import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { LoginCard } from '@/components/auth/login-card';
import { googleSsoConfigured, isDemoSource, providerEnabled } from '@/lib/env';
import { sanitizeNext } from '@/lib/redirect';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Sign in' };

function pick(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = sanitizeNext(pick(params.next));
  const session = await getSession();

  if (session) redirect(next || '/dashboard');

  return (
    <LoginCard
      next={next}
      errorCode={pick(params.error)}
      expired={pick(params.expired) === '1'}
      changed={pick(params.changed) === '1'}
      googleEnabled={googleSsoConfigured}
      passwordEnabled={providerEnabled('password')}
      demoEnabled={providerEnabled('demo')}
      resetEnabled={!isDemoSource}
    />
  );
}
