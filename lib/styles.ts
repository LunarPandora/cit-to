export const controlClass =
  'h-11 w-full rounded-[10px] border border-line bg-surface px-3 text-[16px] text-ink outline-none transition placeholder:text-ink-soft/55 hover:border-ink-soft/25 focus:border-brand-300 focus:ring-[3px] focus:ring-brand-100/80 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft sm:h-10 sm:text-[14px]';

export const inputClass = controlClass;

export const labelClass =
  'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft';

export const hintClass = 'mt-1.5 text-[12.5px] leading-relaxed text-ink-soft';

const buttonBase =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[14px] font-medium transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-200 disabled:cursor-not-allowed disabled:opacity-55';

export const primaryButtonClass = `${buttonBase} min-h-11 bg-brand-700 px-4 py-2 text-white shadow-[0_1px_2px_rgba(128,5,7,0.28)] hover:bg-brand-800 active:translate-y-px sm:min-h-10`;

export const secondaryButtonClass = `${buttonBase} min-h-11 border border-line bg-surface px-4 py-2 text-ink hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-800 active:translate-y-px sm:min-h-10`;

export const ghostButtonClass =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-soft/70 transition hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-100';

export const dateInputClass =
  'h-10 rounded-[10px] border border-line bg-surface px-3 text-[14px] text-ink outline-none transition hover:border-ink-soft/25 focus:border-brand-300 focus:ring-[3px] focus:ring-brand-100/80';

export const cardClass = 'rounded-2xl border border-line bg-surface shadow-card';

export const eyebrowClass =
  'text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700';

export const metaLabelClass =
  'text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft/80';
