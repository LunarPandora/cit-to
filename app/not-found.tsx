import Link from 'next/link';

import { BrandMark } from '@/components/brand-mark';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6">
      <BrandMark className="mb-10" />
      <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-brand-700">
        404
      </p>
      <h1 className="mt-3 text-center font-display text-3xl text-ink sm:text-4xl">
        This short link does not exist
      </h1>
      <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-ink-soft">
        The alias you followed was never created, has expired, or was retired. If someone shared it
        with you, ask them for a fresh link.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-800"
        >
          Back to cit.to
        </Link>
        <Link
          href="/dashboard"
          className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition hover:border-brand-200 hover:text-brand-700"
        >
          Open the dashboard
        </Link>
      </div>
    </main>
  );
}
