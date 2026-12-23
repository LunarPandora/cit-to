'use client';

import { motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';

import { LinkStatusShell } from './link-status-shell';
import { RouteAddress } from './route-address';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function readAddress(pathname: string) {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // Keep the raw path if it holds an invalid escape sequence.
  }
  return `cit.to${decoded}`;
}

export function NotFoundView() {
  const reduce = useReducedMotion() ?? false;
  const pathname = usePathname() ?? '/';

  return (
    <LinkStatusShell>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.4, ease: EASE }}
        className="w-full max-w-lg text-center"
      >
        <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-medium text-ink-soft shadow-card">
          <span className="size-1.5 rounded-full bg-brand-600" />
          Error 404
        </p>

        <div className="mt-6">
          <RouteAddress mode="missing" shortLabel={readAddress(pathname)} />
        </div>

        <h1 className="mt-6 text-balance font-display text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[2.75rem]">
          This page is not here.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-pretty text-[15px] leading-relaxed text-ink-soft">
          The address may be mistyped, expired, or retired. Check it, or ask the sender for a fresh
          link.
        </p>
      </motion.div>
    </LinkStatusShell>
  );
}
