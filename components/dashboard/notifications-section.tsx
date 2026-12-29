'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCheck,
  Link2Off,
  Search,
  SearchX,
  UserCheck,
  X,
} from 'lucide-react';

import { cn } from '@/lib/cn';
import type { NotificationItem, NotificationKind } from '@/lib/notifications-shared';
import {
  KIND_LABEL,
  NOTIFICATION_PAGE_LIMIT,
  NOTIFICATION_PER_OPTIONS,
  notificationsHref,
  type NotificationFilter,
  type NotificationsQuery,
} from '@/lib/notifications-view';
import { controlClass, metaLabelClass, secondaryButtonClass } from '@/lib/styles';

const KIND_ICON: Record<NotificationKind, typeof Bell> = {
  pending: UserCheck,
  expiring: CalendarClock,
  broken: Link2Off,
};

const KIND_STYLE: Record<NotificationKind, string> = {
  pending: 'bg-amber-50 text-amber-700',
  expiring: 'bg-sky-50 text-sky-700',
  broken: 'bg-rose-50 text-rose-700',
};

const READ_STATE_LABEL: Record<NotificationFilter, string> = {
  all: 'All notifications',
  unread: 'Unread only',
  read: 'Read only',
};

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

async function markRead(ids: string[]): Promise<void> {
  const chunks: string[][] = [];
  for (let index = 0; index < ids.length; index += 100) {
    chunks.push(ids.slice(index, index + 100));
  }
  for (const chunk of chunks) {
    const response = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: chunk }),
    });
    if (!response.ok) throw new Error('Could not mark notifications as read.');
  }
}

export function NotificationsSection({
  rows,
  total,
  query,
  unreadIds,
  autoUnreadIds,
  capped,
}: {
  rows: NotificationItem[];
  total: number;
  query: NotificationsQuery;
  unreadIds: string[];
  /** All unread ids in the feed, also outside the active filters. */
  autoUnreadIds: string[];
  capped: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(query.q);
  const [busy, setBusy] = useState(false);
  const [locallyRead, setLocallyRead] = useState<Set<string>>(() => new Set());
  const autoMarkedRef = useRef<Set<string>>(new Set());

  // Viewing the notifications page marks the unread items as read and clears
  // the bell badge in every bell on the page.
  useEffect(() => {
    const pending = autoUnreadIds.filter((id) => !autoMarkedRef.current.has(id));
    if (pending.length === 0) return;
    for (const id of pending) autoMarkedRef.current.add(id);
    void (async () => {
      try {
        await markRead(pending);
        setLocallyRead((current) => new Set([...current, ...pending]));
        window.dispatchEvent(
          new CustomEvent('cit:notifications-read', { detail: { ids: pending } }),
        );
      } catch {
        // Best effort; allow another try when the page loads again.
        for (const id of pending) autoMarkedRef.current.delete(id);
      }
    })();
  }, [autoUnreadIds]);

  useEffect(() => {
    setSearch(query.q);
  }, [query.q]);

  useEffect(() => {
    if (search === query.q) return;
    const timer = window.setTimeout(() => {
      router.replace(notificationsHref(query, { q: search.trim(), page: 1 }), { scroll: false });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [search, query, router]);

  const from = total === 0 ? 0 : (query.page - 1) * query.per + 1;
  const to = Math.min(query.page * query.per, total);
  const totalPages = Math.max(1, Math.ceil(total / query.per));
  const pages = pageWindow(query.page, totalPages);
  const hasFilter = Boolean(query.q || query.kind || query.filter !== 'all');

  const pendingUnreadIds = unreadIds.filter((id) => !locallyRead.has(id));
  const pendingUnreadCount = pendingUnreadIds.length;
  const visibleRows = rows.map((item) =>
    item.unread && locallyRead.has(item.id) ? { ...item, unread: false } : item,
  );

  async function markAllRead() {
    if (pendingUnreadIds.length === 0 || busy) return;
    setBusy(true);
    try {
      await markRead(pendingUnreadIds);
      setLocallyRead((current) => new Set([...current, ...pendingUnreadIds]));
      window.dispatchEvent(
        new CustomEvent('cit:notifications-read', { detail: { ids: pendingUnreadIds } }),
      );
      router.refresh();
    } catch {
      // Marking read is best effort; the next load shows the real state.
    } finally {
      setBusy(false);
    }
  }

  async function openItem(item: NotificationItem) {
    if (!item.unread || locallyRead.has(item.id)) return;
    try {
      await markRead([item.id]);
      setLocallyRead((current) => new Set([...current, item.id]));
      window.dispatchEvent(new CustomEvent('cit:notifications-read', { detail: { ids: [item.id] } }));
      router.refresh();
    } catch {
      // Best effort.
    }
  }

  function clearFilters() {
    setSearch('');
    router.replace(notificationsHref(query, { q: '', kind: null, filter: 'all', page: 1 }), {
      scroll: false,
    });
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-[20rem]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft/60" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notifications"
              aria-label="Search notifications"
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

          <label className="sr-only" htmlFor="notification-kind">
            Filter by type
          </label>
          <select
            id="notification-kind"
            value={query.kind ?? 'all'}
            onChange={(event) => {
              const value = event.target.value;
              router.replace(
                notificationsHref(query, {
                  kind: value === 'all' ? null : (value as NotificationKind),
                  page: 1,
                }),
                { scroll: false },
              );
            }}
            className={cn(
              controlClass,
              'min-w-0 cursor-pointer pr-8 text-[12.5px] sm:w-auto sm:flex-none',
            )}
          >
            <option value="all">All types</option>
            {(Object.keys(KIND_LABEL) as NotificationKind[]).map((key) => (
              <option key={key} value={key}>
                {KIND_LABEL[key]}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="notification-state">
            Filter by read state
          </label>
          <select
            id="notification-state"
            value={query.filter}
            onChange={(event) =>
              router.replace(
                notificationsHref(query, {
                  filter: event.target.value as NotificationFilter,
                  page: 1,
                }),
                { scroll: false },
              )
            }
            className={cn(
              controlClass,
              'min-w-0 cursor-pointer pr-8 text-[12.5px] sm:w-auto sm:flex-none',
            )}
          >
            {(Object.keys(READ_STATE_LABEL) as NotificationFilter[]).map((key) => (
              <option key={key} value={key}>
                {READ_STATE_LABEL[key]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="notification-per-page">
            Rows per page
          </label>
          <select
            id="notification-per-page"
            value={query.per}
            onChange={(event) =>
              router.replace(
                notificationsHref(query, { per: Number(event.target.value), page: 1 }),
                { scroll: false },
              )
            }
            className={cn(
              controlClass,
              'min-w-0 flex-1 cursor-pointer pr-2 text-[12.5px] sm:w-auto sm:flex-none',
            )}
          >
            {NOTIFICATION_PER_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} / page
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={busy || pendingUnreadIds.length === 0}
            className={cn(secondaryButtonClass, 'shrink-0 px-3.5')}
          >
            <CheckCheck className="size-4" />
            Mark all read
          </button>
        </div>
      </div>

      {pendingUnreadCount > 0 ? (
        <p className={metaLabelClass}>
          {pendingUnreadCount.toLocaleString('en-GB')} unread
          {capped ? ` (newest ${NOTIFICATION_PAGE_LIMIT} notifications only)` : ''}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {visibleRows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-canvas text-ink-soft/60">
              {hasFilter ? <SearchX className="size-5" /> : <Bell className="size-5" />}
            </span>
            <p className="mt-4 font-display text-[16px] font-bold text-ink">
              {hasFilter ? 'No notifications match' : 'No notifications'}
            </p>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-soft">
              {query.q
                ? `Nothing matches “${query.q}”. Try a shorter word, or clear the search.`
                : hasFilter
                  ? 'No notifications match these filters.'
                  : 'We will tell you here about pending approvals, links that expire soon and broken destinations.'}
            </p>
            {hasFilter ? (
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
          <ul className="divide-y divide-line/70">
            {visibleRows.map((item) => {
              const Icon = KIND_ICON[item.kind];
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => void openItem(item)}
                    className={cn(
                      'flex items-start gap-3 px-4 py-3.5 transition hover:bg-brand-50/25',
                      item.unread && 'bg-brand-50/35',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg',
                        KIND_STYLE[item.kind],
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-medium leading-snug text-ink">
                          {item.title}
                        </span>
                        <span className="rounded-full bg-canvas px-2 py-px text-[11px] font-medium text-ink-soft ring-1 ring-inset ring-line">
                          {KIND_LABEL[item.kind]}
                        </span>
                      </span>
                      <span className="mt-1 block break-words text-[12.5px] leading-relaxed text-ink-soft">
                        {item.detail}
                      </span>
                    </span>
                    {item.unread ? (
                      <span
                        aria-label="Unread"
                        className="mt-2 size-2 shrink-0 rounded-full bg-brand-600"
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-col gap-2.5 border-t border-line bg-canvas/40 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="tnum text-[12.5px] text-ink-soft/90">
            Showing {from}–{to} of {total}{' '}
            {total === 1 ? 'notification' : 'notifications'}
          </p>

          <nav
            aria-label="Pagination"
            className="flex items-center divide-x divide-line overflow-hidden rounded-lg border border-line bg-surface"
          >
            {query.page > 1 ? (
              <Link
                href={notificationsHref(query, { page: query.page - 1 })}
                className="px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
              >
                Prev
              </Link>
            ) : (
              <span className="px-2.5 py-1.5 text-[12.5px] text-ink-soft/30">Prev</span>
            )}

            {pages.map((page, index) =>
              page === 'gap' ? (
                <span key={`gap-${index}`} className="px-2 py-1.5 text-[12.5px] text-ink-soft/40">
                  …
                </span>
              ) : page === query.page ? (
                <span
                  key={page}
                  aria-current="page"
                  className="tnum bg-brand-700 px-2.5 py-1.5 text-[12.5px] font-medium text-white"
                >
                  {page}
                </span>
              ) : (
                <Link
                  key={page}
                  href={notificationsHref(query, { page })}
                  className="tnum px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
                >
                  {page}
                </Link>
              ),
            )}

            {query.page < totalPages ? (
              <Link
                href={notificationsHref(query, { page: query.page + 1 })}
                className="px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
              >
                Next
              </Link>
            ) : (
              <span className="px-2.5 py-1.5 text-[12.5px] text-ink-soft/30">Next</span>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}
