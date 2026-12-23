export function normalizeDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.slice(0, 10);
  if (trimmed.startsWith('0000')) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return trimmed;
}

export function isDateLike(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.slice(0, 10));
}

export type Validity = 'active' | 'scheduled' | 'expired' | 'always';

export function validity(
  alias: { start_date: string | null; end_date: string | null },
  now: Date = new Date(),
): Validity {
  const today = now.toISOString().slice(0, 10);
  if (alias.start_date && alias.start_date > today) return 'scheduled';
  if (alias.end_date && alias.end_date < today) return 'expired';
  if (!alias.start_date && !alias.end_date) return 'always';
  return 'active';
}

export function dayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function shiftDay(day: string, delta: number): string {
  const parsed = new Date(`${day}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + delta);
  return parsed.toISOString().slice(0, 10);
}

/** The last `count` days as UTC day keys, oldest first, ending today. */
export function daysBack(count: number, now: Date = new Date()): string[] {
  const today = dayKey(now);
  return Array.from({ length: count }, (_, index) => shiftDay(today, index - (count - 1)));
}

/** Every UTC day from `from` to `to`, inclusive, oldest first. */
export function rangeDays(from: string, to: string): string[] {
  const start = normalizeDate(from);
  const end = normalizeDate(to);
  if (!start || !end || start > end) return [];
  const days: string[] = [];
  let cursor = start;
  while (cursor <= end && days.length < 366) {
    days.push(cursor);
    cursor = shiftDay(cursor, 1);
  }
  return days;
}

/**
 * Turns requested stats dates into a valid window: newest day no later than
 * today, oldest day no more than a year back, defaulting to the last 30 days.
 */
export function resolveRange(
  fromRaw: string | undefined,
  toRaw: string | undefined,
  now: Date = new Date(),
): { from: string; to: string } {
  const today = dayKey(now);
  let to = normalizeDate(toRaw) ?? today;
  if (to > today) to = today;
  let from = normalizeDate(fromRaw) ?? shiftDay(to, -29);
  if (from > to) {
    const swap = from;
    from = to;
    to = swap;
  }
  const minFrom = shiftDay(to, -364);
  if (from < minFrom) from = minFrom;
  return { from, to };
}

export function formatShortDay(value: string): string {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(parsed);
}

export function formatDate(value: string | null): string {
  if (!value) return '—';
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
