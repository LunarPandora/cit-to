import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { GOOGLE_ALLOWED_DOMAINS, googleMock } from '@/lib/env';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Mock Google sign-in' };

const ACCOUNTS = [
  { email: 'admin@calvin.ac.id', name: 'Cit Admin', note: 'Admin account' },
  { email: 'staff@calvin.ac.id', name: 'Cit Staff', note: 'Approved user' },
  { email: 'student@calvin.ac.id', name: 'Cit Student', note: 'Pending approval' },
  { email: 'someone@gmail.com', name: 'Personal Gmail', note: 'Blocked by domain check' },
];

function pick(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default async function MockGooglePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!googleMock) notFound();

  const params = await searchParams;
  const state = pick(params.state);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-100 px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700">
          Local mock · not Google
        </p>
        <h1 className="mt-2 font-display text-2xl text-ink">Choose an account</h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          This page replaces Google only while <code className="text-xs">GOOGLE_MOCK=true</code>{' '}
          runs in development. Allowed domains:{' '}
          <span className="font-medium text-ink">{GOOGLE_ALLOWED_DOMAINS.join(', ')}</span>.
        </p>

        <ul className="mt-6 space-y-3">
          {ACCOUNTS.map((account) => (
            <li key={account.email}>
              <a
                href={`/api/auth/google/callback?code=${encodeURIComponent(`mock:${account.email}`)}&state=${encodeURIComponent(state)}`}
                className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition hover:border-brand-500 hover:bg-brand-50"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700">
                  {account.name[0]}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {account.name}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">{account.email}</span>
                </span>
                <span className="ml-auto shrink-0 text-[11px] text-ink-soft">{account.note}</span>
              </a>
            </li>
          ))}
        </ul>

        <a
          href="/login?error=sso_cancelled"
          className="mt-6 block text-center text-sm font-medium text-brand-700 hover:underline"
        >
          Cancel sign-in
        </a>
      </div>
    </main>
  );
}
