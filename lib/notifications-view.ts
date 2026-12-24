import type { NotificationItem, NotificationKind } from './notifications-shared';

export type NotificationFilter = 'all' | 'unread' | 'read';

export type NotificationsQuery = {
  q: string;
  kind: NotificationKind | null;
  filter: NotificationFilter;
  per: number;
  page: number;
};

export const NOTIFICATION_PER_OPTIONS = [10, 25, 50];
export const NOTIFICATION_PAGE_LIMIT = 500;

export const KIND_LABEL: Record<NotificationKind, string> = {
  pending: 'Approvals',
  expiring: 'Expiring links',
  broken: 'Broken destinations',
};

const KINDS: NotificationKind[] = ['pending', 'expiring', 'broken'];
const FILTERS: NotificationFilter[] = ['all', 'unread', 'read'];

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export function parseNotificationsQuery(
  params: Record<string, string | string[] | undefined>,
): NotificationsQuery {
  const rawKind = first(params.kind);
  const kind = KINDS.includes(rawKind as NotificationKind) ? (rawKind as NotificationKind) : null;
  const rawFilter = first(params.filter);
  const filter = FILTERS.includes(rawFilter as NotificationFilter)
    ? (rawFilter as NotificationFilter)
    : 'all';
  const rawPer = Number(first(params.per));
  const per = NOTIFICATION_PER_OPTIONS.includes(rawPer) ? rawPer : 25;
  const rawPage = Number(first(params.page));
  return {
    q: first(params.q).trim().slice(0, 100),
    kind,
    filter,
    per,
    page: Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1,
  };
}

export function applyNotificationsQuery(items: NotificationItem[], query: NotificationsQuery) {
  const needle = query.q.toLowerCase();
  const filtered = items.filter((item) => {
    if (query.kind && item.kind !== query.kind) return false;
    if (query.filter === 'unread' && !item.unread) return false;
    if (query.filter === 'read' && item.unread) return false;
    if (!needle) return true;
    return (
      item.title.toLowerCase().includes(needle) || item.detail.toLowerCase().includes(needle)
    );
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / query.per));
  const page = Math.min(Math.max(1, query.page), totalPages);
  const start = (page - 1) * query.per;

  return {
    rows: filtered.slice(start, start + query.per),
    total,
    totalPages,
    page,
    /** Unread items that match the active filters, on every page. */
    unreadIds: filtered.filter((item) => item.unread).map((item) => item.id),
  };
}

export function notificationsHref(
  query: NotificationsQuery,
  overrides: Partial<NotificationsQuery> = {},
): string {
  const next = { ...query, ...overrides };
  const search = new URLSearchParams();
  if (next.q) search.set('q', next.q);
  if (next.kind) search.set('kind', next.kind);
  if (next.filter !== 'all') search.set('filter', next.filter);
  if (next.per !== 25) search.set('per', String(next.per));
  if (next.page > 1) search.set('page', String(next.page));
  const qs = search.toString();
  return qs ? `/dashboard/notifications?${qs}` : '/dashboard/notifications';
}
