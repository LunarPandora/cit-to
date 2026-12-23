'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';

import { LinkStatusShell } from './link-status-shell';
import { RouteAddress } from './route-address';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const REDIRECT_DELAY_MS = 1800;

export function RedirectView({
  alias,
  target,
  host,
}: {
  alias: string;
  target: string;
  host: string;
}) {
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    if (reduce) {
      window.location.replace(target);
      return;
    }

    const timer = window.setTimeout(() => {
      window.location.replace(target);
    }, REDIRECT_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [reduce, target]);

  return (
    <LinkStatusShell>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.4, ease: EASE }}
        className="w-full max-w-lg text-center"
      >
        <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-medium text-ink-soft shadow-card">
          <span className="relative flex size-2">
            {reduce ? null : (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-60 motion-reduce:hidden" />
            )}
            <span className="relative inline-flex size-2 rounded-full bg-brand-700" />
          </span>
          Redirecting
        </p>

        <h1 className="sr-only">
          Redirecting cit.to/{alias} to {host}
        </h1>

        <div className="mt-6">
          <RouteAddress mode="redirect" shortLabel={`cit.to/${alias}`} targetLabel={host} />
        </div>

        <p className="mt-3">
          <a
            href={target}
            className="inline-flex items-center rounded-lg text-[13px] font-semibold text-brand-700 underline decoration-brand-200 decoration-1 underline-offset-4 transition hover:decoration-brand-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
          >
            Continue now
          </a>
        </p>

        <noscript>
          <meta httpEquiv="refresh" content={`0; url=${target}`} />
        </noscript>
      </motion.div>
    </LinkStatusShell>
  );
}
