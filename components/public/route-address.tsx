'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useId } from 'react';

const PATH_EASE: [number, number, number, number] = [0.22, 0.8, 0.36, 1];
const POP: [number, number, number, number] = [0.34, 1.56, 0.64, 1];

const ROUTE_PATH = 'M42 148 C 104 148 120 66 200 66 C 280 66 290 130 374 86';
const STOP_PATH = 'M42 148 C 104 148 120 66 200 66';

type RouteAddressProps =
  | { mode: 'redirect'; shortLabel: string; targetLabel: string }
  | { mode: 'missing'; shortLabel: string };

function stepEase(count: number) {
  const steps = Math.max(1, count);
  return (t: number) => Math.ceil(t * steps) / steps;
}

function AddressBar({
  shortLabel,
  targetLabel,
  nudge,
  reduce,
}: {
  shortLabel: string;
  targetLabel?: string;
  nudge: boolean;
  reduce: boolean;
}) {
  const shortChars = Math.max(1, shortLabel.length);
  const targetChars = targetLabel ? Math.max(1, targetLabel.length) : 0;
  const shake = nudge && !reduce;
  const missing = !targetLabel;

  return (
    <motion.div
      aria-hidden="true"
      className="mx-auto flex w-full max-w-[330px] items-center gap-2.5 rounded-[13px] border border-line bg-surface px-3 py-2.5 shadow-[0_1px_2px_rgba(63,62,65,0.05),0_14px_26px_-22px_rgba(63,62,65,0.45)]"
      animate={shake ? { x: [0, -4, 3, -2, 1, 0] } : undefined}
      transition={shake ? { duration: 0.42, delay: 0.9, ease: 'easeInOut' } : undefined}
    >
      <span className="flex shrink-0 gap-1">
        <span className="size-1.5 rounded-full bg-[#ddd8d1]" />
        <span className="size-1.5 rounded-full bg-[#ddd8d1]" />
        <span className="size-1.5 rounded-full bg-[#ddd8d1]" />
      </span>

      <span className="flex h-7 min-w-0 flex-1 items-center overflow-hidden rounded-lg bg-canvas px-[9px] font-mono text-xs leading-none text-ink whitespace-nowrap">
        {missing ? (
          <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
            {shortLabel}
          </span>
        ) : (
          <motion.span
            className="inline-block shrink-0 overflow-hidden whitespace-nowrap"
            initial={reduce ? false : { width: `${shortChars}ch` }}
            animate={{ width: '0ch' }}
            transition={{
              duration: reduce ? 0 : 0.5,
              delay: reduce ? 0 : 0.35,
              ease: stepEase(shortChars),
            }}
          >
            {shortLabel}
          </motion.span>
        )}

        {targetLabel ? (
          <motion.span
            className="inline-block shrink-0 overflow-hidden font-semibold whitespace-nowrap text-brand-800"
            initial={reduce ? false : { width: '0ch' }}
            animate={{ width: `${targetChars}ch` }}
            transition={{
              duration: reduce ? 0 : 0.55,
              delay: reduce ? 0 : 0.95,
              ease: stepEase(targetChars),
            }}
          >
            {targetLabel}
          </motion.span>
        ) : null}

        <motion.span
          className="ml-px inline-block h-3.5 w-[1.5px] shrink-0 rounded-[1px] bg-brand-600"
          animate={reduce ? { opacity: 1 } : { opacity: [1, 1, 0, 0] }}
          transition={
            reduce
              ? { duration: 0 }
              : { duration: 1, times: [0, 0.55, 0.56, 1], repeat: Infinity, ease: 'linear' }
          }
        />
      </span>
    </motion.div>
  );
}

export function RouteAddress(props: RouteAddressProps) {
  const reduce = useReducedMotion() ?? false;
  const rawId = useId();
  const pathId = `route-${rawId.replace(/:/g, '')}`;
  const isRedirect = props.mode === 'redirect';
  const pathD = isRedirect ? ROUTE_PATH : STOP_PATH;

  return (
    <div className="w-full">
      <svg
        viewBox="0 0 420 190"
        className="mx-auto h-auto w-full max-w-[23rem] overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <path id={pathId} d={pathD} />
        </defs>

        <path
          d={ROUTE_PATH}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="2 9"
        />
        <motion.path
          d={pathD}
          fill="none"
          stroke="var(--color-brand-700)"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: reduce ? 0 : isRedirect ? 1 : 0.9,
            delay: reduce ? 0 : 0.12,
            ease: PATH_EASE,
          }}
        />

        {reduce ? null : (
          <motion.circle
            r="4.5"
            cx="0"
            cy="0"
            fill="var(--color-brand-500)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.16, delay: 0.08 }}
          >
            <animateMotion
              dur={isRedirect ? '1s' : '0.9s'}
              begin="0.12s"
              fill="freeze"
              calcMode="spline"
              keyPoints="0;1"
              keyTimes="0;1"
              keySplines="0.22 0.8 0.36 1"
            >
              <mpath href={`#${pathId}`} />
            </animateMotion>
          </motion.circle>
        )}

        <circle cx="42" cy="148" r="12" fill="var(--color-brand-50)" />
        <circle cx="42" cy="148" r="5.5" fill="var(--color-brand-700)" />

        {isRedirect ? (
          <g transform="translate(374 86)">
            {reduce ? null : (
              <motion.circle
                cx="0"
                cy="-28"
                fill="none"
                stroke="var(--color-brand-300)"
                strokeWidth="1.5"
                initial={{ r: 18, opacity: 0 }}
                animate={{ r: [18, 31], opacity: [0, 0.5, 0] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut', delay: 1.35 }}
              />
            )}
            <motion.g
              initial={reduce ? false : { opacity: 0, y: -16, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: reduce ? 0 : 0.48, delay: reduce ? 0 : 1.05, ease: POP }}
              style={{ transformBox: 'fill-box', transformOrigin: 'center bottom' }}
            >
              <path
                d="M0 0 C -7 -10 -16 -16 -16 -28 A 16 16 0 1 1 16 -28 C 16 -16 7 -10 0 0 Z"
                fill="var(--color-brand-700)"
              />
              <circle cx="0" cy="-28" r="5.5" fill="var(--color-brand-50)" />
            </motion.g>
          </g>
        ) : (
          <>
            <g transform="translate(374 86)">
              <motion.g
                initial={reduce ? { opacity: 0 } : { opacity: 0.55, y: 0 }}
                animate={{ opacity: 0, y: 18 }}
                transition={{ duration: reduce ? 0 : 0.55, delay: reduce ? 0 : 0.95, ease: 'easeIn' }}
              >
                <path
                  d="M0 0 C -7 -10 -16 -16 -16 -28 A 16 16 0 1 1 16 -28 C 16 -16 7 -10 0 0 Z"
                  fill="#cfcbc5"
                />
                <circle cx="0" cy="-28" r="5.5" fill="var(--color-brand-50)" />
              </motion.g>
            </g>

            <g transform="translate(200 66)">
              {reduce ? null : (
                <motion.circle
                  cx="0"
                  cy="0"
                  fill="none"
                  stroke="var(--color-brand-300)"
                  strokeWidth="1.5"
                  initial={{ r: 17, opacity: 0 }}
                  animate={{ r: [17, 30], opacity: [0, 0.5, 0] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut', delay: 1.1 }}
                />
              )}
              <motion.g
                initial={reduce ? false : { opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: reduce ? 0 : 0.34, delay: reduce ? 0 : 0.85, ease: POP }}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                <circle
                  cx="0"
                  cy="0"
                  r="16"
                  fill="var(--color-surface)"
                  stroke="var(--color-brand-200)"
                  strokeWidth="1.5"
                />
                <path
                  d="M-5.5 -5.5 L5.5 5.5 M5.5 -5.5 L-5.5 5.5"
                  stroke="var(--color-brand-700)"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </motion.g>
            </g>
          </>
        )}
      </svg>

      <div className="mt-4">
        <AddressBar
          shortLabel={props.shortLabel}
          targetLabel={isRedirect ? props.targetLabel : undefined}
          nudge={!isRedirect}
          reduce={reduce}
        />
      </div>

      {isRedirect ? (
        <motion.p
          className="mt-3.5 text-[15px] text-ink-soft"
          initial={reduce ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : 1.3, ease: 'easeOut' }}
        >
          Taking you to <span className="font-medium text-ink">{props.targetLabel}</span>
        </motion.p>
      ) : (
        <motion.p
          className="mt-3 inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1 text-[12px] font-semibold text-brand-800"
          initial={reduce ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 1.15, ease: 'easeOut' }}
        >
          No destination for this alias
        </motion.p>
      )}
    </div>
  );
}
