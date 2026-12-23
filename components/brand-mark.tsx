import Link from 'next/link';

import { cn } from '@/lib/cn';

function Logomark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('shrink-0', className)}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M7.6 6.2v7a2.9 2.9 0 0 0 2.9 2.9h5.9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m13.9 13.5 2.6 2.6-2.6 2.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandMark({
  className,
  href = '/dashboard',
  showTagline = true,
}: {
  className?: string;
  href?: string | null;
  showTagline?: boolean;
}) {
  const mark = (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-brand-700 text-white shadow-[0_1px_2px_rgba(128,5,7,0.35)]"
        aria-hidden="true"
      >
        <Logomark className="size-[21px]" />
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">
          cit.to
        </span>
        {showTagline ? (
          <span className="mt-1 truncate text-[11px] font-medium uppercase tracking-[0.1em] text-ink-soft/80">
            Calvin Institute of Technology
          </span>
        ) : null}
      </span>
    </span>
  );

  if (!href) return mark;

  return (
    <Link href={href} className="inline-flex transition hover:opacity-90">
      {mark}
    </Link>
  );
}

export { Logomark };
