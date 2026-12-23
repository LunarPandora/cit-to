'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, SearchX, X } from 'lucide-react';

import { activityLabel, type ActivityEntry } from '@/lib/access-shared';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/date';
import { cardClass, controlClass } from '@/lib/styles';

const PER_PAGE_OPTIONS = [10, 25, 50];

function pageWindow(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages: (number | 'gap')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('gap');
  for (let page = start; page <= end; page += 1) pages.push(page);
  if (end < total - 1) pages.push('gap');
  pages.push(total);
  return pages;
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  return (
    <tr className="border-b border-line/70 last:border-0">
      <td className="tnum whitespace-nowrap px-4 py-2.5 text-[12px] text-ink-soft">
        {formatDateTime(entry.at)}
      </td>
      <td className="px-4 py-2.5">
        <p className="text-[13px] font-medium text-ink">{entry.actor_name}</p>
        <p className="text-[12px] text-ink-soft">{entry.actor_email}</p>
      </td>
      <td className="whitespace-nowrap px-4 py-2.5 text-[13px] text-ink">
        {activityLabel(entry.action)}
      </td>
      <td className="px-4 py-2.5 text-[13px] text-ink">
        <span className="font-medium">{entry.target}</span>
        {entry.detail ? (
          <span className="mt-0.5 block max-w-[24rem] break-words text-[12px] text-ink-soft">
            {entry.detail}
          </span>
        ) : null}
      </td>
    </tr>
  );
}

export function ActivityLog({ entries }: { entries: ActivityEntry[] }) {
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('all');
  const [per, setPer] = useState(10);
  const [page, setPage] = useState(1);

  const actionOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const entry of entries) {
      if (!seen.has(entry.action)) seen.set(entry.action, activityLabel(entry.action));
    }
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (action !== 'all' && entry.action !== action) return false;
      if (!q) return true;
      return [
        entry.actor_name,
        entry.actor_email,
        activityLabel(entry.action),
        entry.target,
        entry.detail ?? '',
        formatDateTime(entry.at),
      ].some((value) => value.toLowerCase().includes(q));
    });
  }, [entries, search, action]);

  useEffect(() => {
    setPage(1);
  }, [search, action, per]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / per));
  const safePage = Math.min(page, totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * per + 1;
  const to = Math.min(safePage * per, total);
  const pageEntries = filtered.slice(from === 0 ? 0 : from - 1, to);
  const pages = pageWindow(safePage, totalPages);
  const hasFilters = search.trim() !== '' || action !== 'all';

  function clearFilters() {
    setSearch('');
    setAction('all');
  }

  return (
    <section className={cn(cardClass, 'overflow-hidden')}>
      <div className="border-b border-line px-4 py-4 sm:px-5">
        <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">
          Activity log
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
          Sign-ins, user changes, link changes and CSV exports. The newest event is first.
        </p>
      </div>

      {entries.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-ink-soft sm:px-5">
          No activity recorded yet.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-2.5 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="relative w-full sm:max-w-[20rem]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft/60" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search user, event, or target"
                aria-label="Search activity"
                className={cn(controlClass, 'pl-9 pr-8')}
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-soft/70 transition hover:bg-canvas hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <label className="sr-only" htmlFor="activity-filter">
                Filter by event
              </label>
              <select
                id="activity-filter"
                value={action}
                onChange={(event) => setAction(event.target.value)}
                className={cn(
                  controlClass,
                  'min-w-0 flex-1 cursor-pointer pr-2 text-[12.5px] sm:w-auto sm:flex-none',
                )}
              >
                <option value="all">All events</option>
                {actionOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="activity-per-page">
                Events per page
              </label>
              <select
                id="activity-per-page"
                value={per}
                onChange={(event) => setPer(Number(event.target.value))}
                className={cn(
                  controlClass,
                  'min-w-0 flex-1 cursor-pointer pr-2 text-[12.5px] sm:w-auto sm:flex-none',
                )}
              >
                {PER_PAGE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option} / page
                  </option>
                ))}
              </select>
            </div>
          </div>

          {total === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-canvas text-ink-soft/60">
                <SearchX className="size-5" />
              </span>
              <p className="mt-4 font-display text-[16px] font-bold text-ink">No events match</p>
              <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-soft">
                Nothing matches the current event filter and search. Try a different word or clear
                the filters.
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 text-[13px] font-medium text-brand-700 hover:underline"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[720px] text-left">
                  <thead className="border-b border-line bg-canvas/60 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft/80">
                    <tr>
                      <th className="px-4 py-2.5">When</th>
                      <th className="px-4 py-2.5">Who</th>
                      <th className="px-4 py-2.5">Event</th>
                      <th className="px-4 py-2.5">Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageEntries.map((entry) => (
                      <ActivityRow key={entry.id} entry={entry} />
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-line/70 md:hidden">
                {pageEntries.map((entry) => (
                  <div key={entry.id} className="p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[13px] font-medium text-ink">
                        {activityLabel(entry.action)}
                      </p>
                      <p className="tnum shrink-0 text-[11.5px] text-ink-soft/80">
                        {formatDateTime(entry.at)}
                      </p>
                    </div>
                    <div className="mt-1.5">
                      <p className="break-words text-[12.5px] text-ink">
                        <span className="font-medium">{entry.target}</span>
                      </p>
                      {entry.detail ? (
                        <p className="mt-0.5 break-words text-[12px] text-ink-soft">
                          {entry.detail}
                        </p>
                      ) : null}
                    </div>
                    <p className="mt-1.5 break-words text-[11.5px] text-ink-soft">
                      {entry.actor_name} · {entry.actor_email}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {total > 0 ? (
            <div className="flex flex-col gap-2.5 border-t border-line bg-canvas/40 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="tnum text-[12.5px] text-ink-soft/90">
                Showing {from}–{to} of {total} {total === 1 ? 'event' : 'events'}
              </p>

              <nav
                aria-label="Activity pagination"
                className="flex items-center divide-x divide-line overflow-hidden rounded-lg border border-line bg-surface"
              >
                {safePage > 1 ? (
                  <button
                    type="button"
                    onClick={() => setPage(safePage - 1)}
                    className="px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
                  >
                    Prev
                  </button>
                ) : (
                  <span className="px-2.5 py-1.5 text-[12.5px] text-ink-soft/30">Prev</span>
                )}

                {pages.map((pageNumber, index) =>
                  pageNumber === 'gap' ? (
                    <span
                      key={`gap-${index}`}
                      className="px-2 py-1.5 text-[12.5px] text-ink-soft/40"
                    >
                      …
                    </span>
                  ) : pageNumber === safePage ? (
                    <span
                      key={pageNumber}
                      aria-current="page"
                      className="tnum bg-brand-700 px-2.5 py-1.5 text-[12.5px] font-medium text-white"
                    >
                      {pageNumber}
                    </span>
                  ) : (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => setPage(pageNumber)}
                      className="tnum px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
                    >
                      {pageNumber}
                    </button>
                  ),
                )}

                {safePage < totalPages ? (
                  <button
                    type="button"
                    onClick={() => setPage(safePage + 1)}
                    className="px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
                  >
                    Next
                  </button>
                ) : (
                  <span className="px-2.5 py-1.5 text-[12.5px] text-ink-soft/30">Next</span>
                )}
              </nav>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
