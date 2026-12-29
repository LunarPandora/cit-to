'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, CheckCheck, Link2Off, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/cn';
import type {
  NotificationFeed,
  NotificationItem,
  NotificationKind,
} from '@/lib/notifications-shared';
import { ghostButtonClass } from '@/lib/styles';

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

const POLL_MS = 60_000;
const EMPTY: NotificationFeed = { items: [], unread: 0 };
const NOTIFIED_KEY = 'cit_notified_ids';
const NOTIFIED_MAX = 300;

// Shared by both bells (sidebar and header) and kept in localStorage, so a
// notification toasts once per browser even when the feed reorders or the
// page reloads or opens in another tab.
let notifiedCache: Set<string> | null = null;

function notifiedIds(): Set<string> {
  const set = new Set<string>();
  try {
    const raw = window.localStorage.getItem(NOTIFIED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) {
      for (const id of parsed) if (typeof id === 'string') set.add(id);
    }
  } catch {
    // Use the in-memory set when storage is blocked.
  }
  if (notifiedCache) {
    for (const id of notifiedCache) set.add(id);
  }
  notifiedCache = set;
  return set;
}

function rememberNotified(ids: string[]): void {
  if (ids.length === 0) return;
  const set = notifiedIds();
  let changed = false;
  for (const id of ids) {
    if (!set.has(id)) {
      set.add(id);
      changed = true;
    }
  }
  if (!changed) return;
  try {
    const keep = Array.from(set).slice(-NOTIFIED_MAX);
    if (keep.length !== set.size) {
      set.clear();
      for (const id of keep) set.add(id);
    }
    window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(keep));
  } catch {
    // Keep the in-memory set when storage is blocked.
  }
}

export function NotificationBell({
  align = 'right',
  className,
  quiet = false,
}: {
  align?: 'left' | 'right';
  className?: string;
  /** No toasts while the notifications page is open. */
  quiet?: boolean;
}) {
  const [feed, setFeed] = useState<NotificationFeed>(EMPTY);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef(false);
  const openRef = useRef(false);
  const quietRef = useRef(quiet);
  openRef.current = open;
  quietRef.current = quiet;

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as NotificationFeed | null;
      if (!data || !Array.isArray(data.items)) return;

      // The first load only records what is already there; it does not toast.
      // No toasts while the bell panel or the notifications page is open.
      if (loadedRef.current && !openRef.current && !quietRef.current) {
        const seen = notifiedIds();
        const fresh = data.items.filter((item) => item.unread && !seen.has(item.id));
        for (const item of fresh.slice(0, 3)) {
          toast(item.title, { id: item.id, description: item.detail });
        }
      }
      rememberNotified(data.items.map((item) => item.id));
      loadedRef.current = true;
      setFeed({ items: data.items, unread: data.unread });
    } catch {
      // Keep the last feed when the network drops.
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, POLL_MS);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markRead = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const marked = new Set(ids);
      setFeed((current) => {
        const items = current.items.map((item) =>
          marked.has(item.id) ? { ...item, unread: false } : item,
        );
        return { items, unread: items.filter((item) => item.unread).length };
      });
    } catch {
      // Marking read is best effort; the next poll shows the real state.
    } finally {
      setBusy(false);
    }
  }, []);

  // The notifications page clears the badge when it marks items read.
  useEffect(() => {
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<{ ids?: string[] }>).detail;
      const ids = detail?.ids;
      if (!Array.isArray(ids) || ids.length === 0) return;
      const marked = new Set(ids);
      setFeed((current) => {
        let changed = false;
        const items = current.items.map((item) => {
          if (!marked.has(item.id) || !item.unread) return item;
          changed = true;
          return { ...item, unread: false };
        });
        if (!changed) return current;
        return { items, unread: items.filter((item) => item.unread).length };
      });
    };
    window.addEventListener('cit:notifications-read', onRead);
    return () => window.removeEventListener('cit:notifications-read', onRead);
  }, []);

  // Opening the panel acknowledges what it shows, so the alert does not come
  // back. New items that arrive while it is open are acknowledged too.
  useEffect(() => {
    if (!open) return;
    const ids = feed.items.filter((item) => item.unread).map((item) => item.id);
    if (ids.length === 0) return;
    void markRead(ids);
  }, [open, feed, markRead]);

  const unreadIds = feed.items.filter((item) => item.unread).map((item) => item.id);

  function openItem(item: NotificationItem) {
    if (item.unread) void markRead([item.id]);
    setOpen(false);
  }

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={feed.unread > 0 ? `Notifications, ${feed.unread} unread` : 'Notifications'}
        aria-expanded={open}
        title="Notifications"
        className={cn(ghostButtonClass, 'relative')}
      >
        <Bell className="size-4" />
        {feed.unread > 0 ? (
          <span className="tnum absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold leading-4 text-white">
            {feed.unread > 99 ? '99+' : feed.unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            'absolute top-full z-50 mt-1.5 w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop',
            align === 'left' ? 'left-0' : 'right-0',
          )}
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="font-display text-[14px] font-bold tracking-[-0.01em] text-ink">
              Notifications
            </p>
            <button
              type="button"
              onClick={() => void markRead(unreadIds)}
              disabled={busy || unreadIds.length === 0}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[12px] font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCheck className="size-3.5" />
              Mark all read
            </button>
          </div>

          {feed.items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <span className="grid size-10 place-items-center rounded-full bg-canvas text-ink-soft/60">
                <Bell className="size-4" />
              </span>
              <p className="mt-3 text-[13px] font-medium text-ink">No notifications</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                We will tell you here about pending approvals, links that expire soon and broken
                destinations.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-line/70 overflow-y-auto">
              {feed.items.map((item) => {
                const Icon = KIND_ICON[item.kind];
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={() => openItem(item)}
                      className={cn(
                        'flex items-start gap-2.5 px-4 py-3 transition hover:bg-canvas/70',
                        item.unread && 'bg-brand-50/35',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg',
                          KIND_STYLE[item.kind],
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium leading-snug text-ink">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block break-words text-[12px] leading-relaxed text-ink-soft">
                          {item.detail}
                        </span>
                      </span>
                      {item.unread ? (
                        <span
                          aria-label="Unread"
                          className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-600"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-line bg-canvas/40 px-4 py-2.5 text-center">
            <Link
              href="/dashboard/notifications"
              onClick={() => setOpen(false)}
              className="text-[12.5px] font-medium text-brand-700 underline-offset-2 hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
