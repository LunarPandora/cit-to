import { getSeenNotifications, listUsers, type SessionAccess } from './access';
import { dayKey, formatDate, shiftDay } from './date';
import { cachedDestinationHealth, checkDestination } from './link-preview';
import type { NotificationFeed, NotificationItem, NotificationKind } from './notifications-shared';
import { getRepository } from './repo';
import type { Alias } from './repo/types';
import type { SessionUser } from './session-token';

const EXPIRING_DAYS = 7;
const MAX_ITEMS = 30;
const CHECKS_PER_REQUEST = 8;

const globalChecks = globalThis as unknown as {
  __citDestChecksInFlight?: Set<string>;
};

/** Starts background destination checks, capped per request and deduplicated. */
function scheduleDestinationChecks(rows: Alias[]): void {
  const inFlight = (globalChecks.__citDestChecksInFlight ??= new Set());
  let started = 0;
  for (const row of rows) {
    if (started >= CHECKS_PER_REQUEST) break;
    if (!row.value || inFlight.has(row.value)) continue;
    if (cachedDestinationHealth(row.value)) continue;
    inFlight.add(row.value);
    started += 1;
    void checkDestination(row.value)
      .catch(() => undefined)
      .finally(() => inFlight.delete(row.value));
  }
}

const KIND_RANK: Record<NotificationKind, number> = { broken: 0, pending: 1, expiring: 2 };

function daysUntil(day: string, today: string): number {
  const target = Date.parse(`${day}T00:00:00Z`);
  const start = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(target) || !Number.isFinite(start)) return 0;
  return Math.round((target - start) / 86_400_000);
}

export async function buildNotificationFeed(
  session: SessionUser,
  access: SessionAccess,
  options: { maxItems?: number } = {},
): Promise<NotificationFeed> {
  const maxItems = Math.max(0, Math.floor(options.maxItems ?? MAX_ITEMS));
  const items: NotificationItem[] = [];
  const today = dayKey();
  const soon = shiftDay(today, EXPIRING_DAYS);

  if (access.admin) {
    try {
      const users = await listUsers();
      for (const user of users) {
        if (user.role !== 'pending') continue;
        items.push({
          id: `pending:${user.email}`,
          kind: 'pending',
          title: 'New account waiting for approval',
          detail: `${user.name || user.email} · ${user.email}`,
          href: '/dashboard/admin',
          unread: true,
        });
      }
    } catch {
      // The approval list is optional; never block the whole feed on it.
    }
  }

  try {
    const repository = await getRepository(session);
    const rows = await repository.list();

    for (const row of rows) {
      if (!row.end_date) continue;
      if (row.end_date < today || row.end_date > soon) continue;
      const left = daysUntil(row.end_date, today);
      items.push({
        id: `expiring:${row.alias}:${row.end_date}`,
        kind: 'expiring',
        title: `cit.to/${row.alias} expires ${left <= 0 ? 'today' : `in ${left} ${left === 1 ? 'day' : 'days'}`}`,
        detail: `Ends ${formatDate(row.end_date)} · ${row.value}`,
        href: '/dashboard?status=soon',
        unread: true,
      });
    }

    if (access.approved) {
      scheduleDestinationChecks(rows);
      for (const row of rows) {
        const health = cachedDestinationHealth(row.value);
        if (!health || health.ok) continue;
        items.push({
          // The id stays the same when the failure reason changes, so one broken
          // destination does not raise a new alert each time it is checked.
          id: `broken:${row.alias}:${row.value}`,
          kind: 'broken',
          title: `cit.to/${row.alias} has a broken destination`,
          detail: `${row.value} — ${health.reason ?? 'did not respond'}`,
          href: `/dashboard/stats?alias=${encodeURIComponent(row.alias)}`,
          unread: true,
        });
      }
    }
  } catch {
    // If the API is unavailable, show what we can (for example pending users).
  }

  items.sort(
    (a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.title.localeCompare(b.title),
  );

  const seen = new Set(await getSeenNotifications(session.email).catch(() => [] as string[]));
  const limited = items.slice(0, maxItems).map((item) => ({
    ...item,
    unread: !seen.has(item.id),
  }));

  return {
    items: limited,
    unread: limited.filter((item) => item.unread).length,
  };
}

