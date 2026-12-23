import type { Alias } from './repo/types';

export type AliasRow = Alias & {
  hits_7d: number;
  hits_30d: number;
  hits_total: number;
  last_hit_day: string | null;
  can_delete?: boolean;
};

export type SortKey = 'alias' | 'value' | 'start_date' | 'end_date' | 'hits';

export type TableQuery = {
  q: string;
  sort: SortKey | null;
  dir: 'asc' | 'desc';
  per: number;
  page: number;
};

export const PER_PAGE_OPTIONS = [10, 25, 50];

const SORT_KEYS: SortKey[] = ['alias', 'value', 'start_date', 'end_date', 'hits'];

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export function parseQuery(params: Record<string, string | string[] | undefined>): TableQuery {
  const rawSort = first(params.sort);
  const sort = SORT_KEYS.includes(rawSort as SortKey) ? (rawSort as SortKey) : null;
  const rawPer = Number(first(params.per));
  const per = PER_PAGE_OPTIONS.includes(rawPer) ? rawPer : 25;
  const rawPage = Number(first(params.page));
  return {
    q: first(params.q).trim(),
    sort,
    dir: first(params.dir) === 'desc' ? 'desc' : 'asc',
    per,
    page: Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1,
  };
}

function compareValues(a: AliasRow, b: AliasRow, key: SortKey): number {
  if (key === 'hits') return a.hits_30d - b.hits_30d;
  const left = a[key];
  const right = b[key];
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left < right ? -1 : left > right ? 1 : 0;
}

export function applyQuery(
  rows: AliasRow[],
  query: TableQuery,
  options: { aliasOnly?: boolean } = {},
) {
  const needle = query.q.toLowerCase();
  const filtered = needle
    ? rows.filter(
        (row) =>
          row.alias.toLowerCase().includes(needle) ||
          (!options.aliasOnly && row.value.toLowerCase().includes(needle)),
      )
    : rows;

  // Unapproved users only see aliases and dates, so do not let them sort by
  // hidden fields (destination or traffic).
  const sortKey =
    options.aliasOnly && (query.sort === 'value' || query.sort === 'hits') ? null : query.sort;

  const sorted = sortKey
    ? [...filtered].sort((a, b) => {
        const result = compareValues(a, b, sortKey);
        return query.dir === 'asc' ? result : -result;
      })
    : filtered;

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / query.per));
  const page = Math.min(Math.max(1, query.page), totalPages);
  const start = (page - 1) * query.per;

  return {
    rows: sorted.slice(start, start + query.per),
    total,
    totalPages,
    page,
  };
}

export function hrefWith(query: TableQuery, base = '/dashboard'): string {
  const search = new URLSearchParams();
  if (query.q) search.set('q', query.q);
  if (query.sort) {
    search.set('sort', query.sort);
    search.set('dir', query.dir);
  }
  if (query.per !== 25) search.set('per', String(query.per));
  if (query.page > 1) search.set('page', String(query.page));
  const qs = search.toString();
  return qs ? `${base}?${qs}` : base;
}
