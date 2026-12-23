import { formatShortDay } from '@/lib/date';

export function HitChart({
  days,
  endLabel = 'Today',
}: {
  days: { day: string; hits: number; expired: number }[];
  endLabel?: string;
}) {
  if (days.length === 0) {
    return (
      <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-10 text-center text-[13px] text-ink-soft">
        No traffic recorded yet. Hits appear here the first time someone follows the link.
      </p>
    );
  }

  const peak = Math.max(1, ...days.map((entry) => entry.hits + entry.expired));
  const total = days.reduce((sum, entry) => sum + entry.hits, 0);
  const middle = days[Math.floor(days.length / 2)];

  return (
    <div className="mt-5">
      <div
        className="flex h-32 items-end gap-[2px] sm:gap-1"
        role="img"
        aria-label={`Daily hits for ${days.length} days, ${total} hits in total.`}
      >
        {days.map((entry) => {
          const hits = (entry.hits / peak) * 100;
          const expired = (entry.expired / peak) * 100;
          return (
            <div
              key={entry.day}
              className="flex h-full flex-1 flex-col justify-end gap-px"
              title={`${formatShortDay(entry.day)} — ${entry.hits} ${
                entry.hits === 1 ? 'hit' : 'hits'
              }${entry.expired ? `, ${entry.expired} expired` : ''}`}
            >
              {hits > 0 ? (
                <div
                  className="w-full rounded-t-[2px] bg-brand-700/85"
                  style={{ height: `${Math.max(hits, 1.5)}%` }}
                />
              ) : null}
              {expired > 0 ? (
                <div
                  className="w-full bg-rose-300/80"
                  style={{ height: `${Math.max(expired, 1.5)}%` }}
                />
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-line/70 pt-2 text-[11px] text-ink-soft/70">
        <span>{formatShortDay(days[0].day)}</span>
        <span>{formatShortDay(middle.day)}</span>
        <span>{endLabel}</span>
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] text-ink-soft/80">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-brand-700/85" />
          Hits
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-rose-300/80" />
          Expired link followed
        </span>
      </div>
    </div>
  );
}
