import { cardClass } from '@/lib/styles';

export function Breakdown({
  title,
  hint,
  rows,
  empty,
  formatName,
  limit = 6,
}: {
  title: string;
  hint: string;
  rows: { name: string; hits: number }[];
  empty: string;
  formatName?: (name: string) => string;
  limit?: number;
}) {
  const total = rows.reduce((sum, row) => sum + row.hits, 0);
  const peak = Math.max(1, ...rows.map((row) => row.hits));

  return (
    <section className={cardClass + ' p-4 sm:p-5'}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[15px] font-bold text-ink">{title}</h2>
        {total > 0 ? (
          <span className="tnum text-[11.5px] text-ink-soft/80">
            {total.toLocaleString('en-GB')}
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-soft/80">{hint}</p>

      {rows.length === 0 ? (
        <p className="mt-4 text-[13px] text-ink-soft">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.slice(0, limit).map((row) => (
            <li key={row.name}>
              <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="truncate text-ink">
                  {formatName
                    ? formatName(row.name)
                    : row.name === 'direct'
                      ? 'Direct / no referrer'
                      : row.name}
                </span>
                <span className="tnum shrink-0 text-ink-soft">
                  {row.hits.toLocaleString('en-GB')}
                </span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-canvas">
                <div
                  className="h-full rounded-full bg-brand-700/70"
                  style={{ width: `${Math.max(4, (row.hits / peak) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
