'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  CalendarPlus,
  Check,
  Copy,
  Link2,
  Pencil,
  Plus,
  QrCode,
  Search,
  SearchX,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { LinkPreview } from '@/components/ui/link-preview';
import { UserAvatar } from '@/components/ui/user-avatar';
import { cn } from '@/lib/cn';
import { formatDate, validity } from '@/lib/date';
import {
  PER_PAGE_OPTIONS,
  STATUS_FILTER_LABEL,
  hrefWith,
  type AliasRow,
  type SortKey,
  type StatusFilter,
  type TableQuery,
} from '@/lib/aliases-view';
import type { Alias } from '@/lib/repo/types';
import {
  controlClass,
  ghostButtonClass,
  metaLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/lib/styles';
import { AliasFormDialog } from './alias-form-dialog';
import { BulkDeleteDialog, ExtendExpiryDialog } from './bulk-dialogs';
import { DeleteAliasDialog } from './delete-alias-dialog';

const STATUS_STYLE: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  scheduled: 'bg-sky-50 text-sky-700 ring-sky-200/70',
  expired: 'bg-rose-50 text-rose-700 ring-rose-200/70',
  always: 'bg-canvas text-ink-soft ring-line',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  scheduled: 'Scheduled',
  expired: 'Expired',
  always: 'No expiry',
};

const DOT_STYLE: Record<string, string> = {
  active: 'bg-emerald-500',
  scheduled: 'bg-sky-500',
  expired: 'bg-rose-500',
  always: 'bg-ink-soft/40',
};

const bulkButtonClass = `${secondaryButtonClass} min-h-9 px-3 py-1.5 text-[13px] sm:min-h-9`;

export function StatusBadge({ alias }: { alias: Alias }) {
  const state = validity(alias);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-[3px] text-[11px] font-medium ring-1 ring-inset',
        STATUS_STYLE[state],
      )}
    >
      <span className={cn('size-1 rounded-full', DOT_STYLE[state])} />
      {STATUS_LABEL[state]}
    </span>
  );
}

export function CopyButton({
  value,
  label = 'Copy destination',
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Clipboard is not available in this browser.');
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className={ghostButtonClass}
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
    </button>
  );
}

/** Copies the working short URL for this alias on the current site origin. */
export function CopyShortLinkButton({ alias }: { alias: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const path = alias
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    const link = `${window.location.origin}/${path}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      toast.success('Short link copied', { description: link });
    } catch {
      toast.error('Clipboard is not available in this browser.');
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy short link for ${alias}`}
      title="Copy short link"
      className={ghostButtonClass}
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Link2 className="size-3.5" />}
    </button>
  );
}

function SortHeader({
  column,
  label,
  query,
  align = 'left',
}: {
  column: SortKey;
  label: string;
  query: TableQuery;
  align?: 'left' | 'right';
}) {
  const active = query.sort === column;
  const nextDir = active && query.dir === 'asc' ? 'desc' : 'asc';
  const Icon = !active ? ArrowUpDown : query.dir === 'asc' ? ArrowUp : ArrowDown;

  return (
    <Link
      href={hrefWith({ ...query, sort: column, dir: nextDir, page: 1 })}
      className={cn(
        'inline-flex items-center gap-1 transition hover:text-ink',
        align === 'right' && 'flex-row-reverse',
        active && 'text-brand-800',
      )}
    >
      {label}
      <Icon className={cn('size-3', active ? 'opacity-100' : 'opacity-30')} />
    </Link>
  );
}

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

export function AliasesSection({
  rows,
  total,
  query,
  canManage,
}: {
  rows: AliasRow[];
  total: number;
  query: TableQuery;
  canManage: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(query.q);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Alias | null>(null);
  const [deleting, setDeleting] = useState<Alias | null>(null);
  const [removed, setRemoved] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [extendOpen, setExtendOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    setSearch(query.q);
  }, [query.q]);

  useEffect(() => {
    if (search === query.q) return;
    const timer = window.setTimeout(() => {
      router.replace(hrefWith({ ...query, q: search.trim(), page: 1 }), { scroll: false });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [search, query, router]);

  const visible = rows.filter((row) => !removed.includes(row.id));

  // Drop selected ids that are no longer on this page.
  useEffect(() => {
    const ids = new Set(rows.filter((row) => !removed.includes(row.id)).map((row) => row.id));
    setSelected((current) => {
      const next = current.filter((id) => ids.has(id));
      return next.length === current.length ? current : next;
    });
  }, [rows, removed]);

  const selectedRows = visible.filter((row) => selected.includes(row.id));
  const allSelected = visible.length > 0 && visible.every((row) => selected.includes(row.id));
  const canBulkDelete = selectedRows.some((row) => row.can_delete !== false);

  const from = total === 0 ? 0 : (query.page - 1) * query.per + 1;
  const to = Math.min(query.page * query.per, total);
  const totalPages = Math.max(1, Math.ceil(total / query.per));
  const pages = pageWindow(query.page, totalPages);
  const hasFilter = Boolean(query.q || query.status);

  function toggleRow(id: number) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function toggleAll() {
    if (allSelected) {
      setSelected([]);
    } else {
      setSelected(visible.map((row) => row.id));
    }
  }

  function clearFilters() {
    setSearch('');
    router.replace(hrefWith({ ...query, q: '', status: null, page: 1 }), { scroll: false });
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(alias: Alias) {
    setEditing(alias);
    setFormOpen(true);
  }

  const qrZipHref = `/api/export/qr?aliases=${selectedRows
    .map((row) => encodeURIComponent(row.alias))
    .join(',')}`;

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-[20rem]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft/60" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search alias or destination"
              aria-label="Search short links"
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

          <label className="sr-only" htmlFor="status-filter">
            Filter by status
          </label>
          <select
            id="status-filter"
            value={query.status ?? 'all'}
            onChange={(event) => {
              const value = event.target.value;
              router.replace(
                hrefWith({
                  ...query,
                  status: value === 'all' ? null : (value as StatusFilter),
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
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_FILTER_LABEL) as StatusFilter[]).map((key) => (
              <option key={key} value={key}>
                {STATUS_FILTER_LABEL[key]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="per-page">
            Rows per page
          </label>
          <select
            id="per-page"
            value={query.per}
            onChange={(event) =>
              router.replace(
                hrefWith({ ...query, per: Number(event.target.value), page: 1 }),
                { scroll: false },
              )
            }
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
          {canManage ? (
            <button type="button" onClick={openCreate} className={cn(primaryButtonClass, 'shrink-0 px-3.5')}>
              <Plus className="size-4" />
              New link
            </button>
          ) : null}
        </div>
      </div>

      {canManage && selectedRows.length > 0 ? (
        <div
          aria-label="Bulk actions"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50/50 px-3.5 py-2.5 shadow-card"
        >
          <span className="tnum text-[13px] font-medium text-ink">
            {selectedRows.length} selected
          </span>
          <span className="hidden text-[12px] text-ink-soft md:inline">
            Actions apply to the selected links on this page.
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExtendOpen(true)}
              className={bulkButtonClass}
            >
              <CalendarPlus className="size-3.5" />
              Extend expiry
            </button>
            <a href={qrZipHref} download className={bulkButtonClass}>
              <QrCode className="size-3.5" />
              Download QR ZIP
            </a>
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              disabled={!canBulkDelete}
              title={canBulkDelete ? undefined : 'You can only delete links you added.'}
              className={cn(
                bulkButtonClass,
                'text-rose-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-50',
              )}
            >
              <Trash2 className="size-3.5" />
              Delete
            </button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="px-2 text-[12.5px] text-ink-soft underline-offset-2 transition hover:text-ink hover:underline"
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-canvas text-ink-soft/60">
              <SearchX className="size-5" />
            </span>
            <p className="mt-4 font-display text-[16px] font-bold text-ink">No links match</p>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-soft">
              {query.q
                ? `Nothing matches “${query.q}”. Try a shorter word, or clear the search.`
                : query.status
                  ? `No links match the “${STATUS_FILTER_LABEL[query.status]}” filter.`
                  : canManage
                    ? 'Create your first short link and it will show up here.'
                    : 'There are no short links yet.'}
            </p>
            {hasFilter ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 text-[13px] font-medium text-brand-700 hover:underline"
              >
                Clear filters
              </button>
            ) : canManage ? (
              <button type="button" onClick={openCreate} className={cn(primaryButtonClass, 'mt-4')}>
                <Plus className="size-4" />
                New link
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <table className="w-full min-w-[900px] table-fixed text-left">
                <colgroup>
                  {canManage ? <col className="w-[40px]" /> : null}
                  <col className="w-[20%]" />
                  <col className="w-[176px]" />
                  <col />
                  <col className="w-[104px]" />
                  <col className="w-[104px]" />
                  <col className="w-[76px]" />
                  <col className="w-[104px]" />
                  {canManage ? <col className="w-[116px]" /> : null}
                </colgroup>
                <thead className="border-b border-line bg-canvas/60">
                  <tr className={metaLabelClass}>
                    {canManage ? (
                      <th className="px-2 py-2.5">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleAll}
                          aria-label="Select all links on this page"
                          className="size-4 cursor-pointer accent-brand-700"
                        />
                      </th>
                    ) : null}
                    <th className="px-4 py-2.5 font-semibold">
                      <SortHeader column="alias" label="Short URL" query={query} />
                    </th>
                    <th className="px-4 py-2.5 font-semibold">Author</th>
                    <th className="px-4 py-2.5 font-semibold">
                      <SortHeader column="value" label="Destination" query={query} />
                    </th>
                    <th className="px-4 py-2.5 font-semibold">
                      <SortHeader column="start_date" label="Starts" query={query} />
                    </th>
                    <th className="px-4 py-2.5 font-semibold">
                      <SortHeader column="end_date" label="Expires" query={query} />
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      <SortHeader column="hits" label="Hits 30d" query={query} align="right" />
                    </th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    {canManage ? <th className="px-3 py-2.5" /> : null}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr
                      key={row.id}
                      className={cn(
                        'group border-b border-line/70 transition-colors last:border-0 hover:bg-brand-50/25',
                        selected.includes(row.id) && 'bg-brand-50/40',
                      )}
                    >
                      {canManage ? (
                        <td className="px-2 py-3 align-top">
                          <input
                            type="checkbox"
                            checked={selected.includes(row.id)}
                            onChange={() => toggleRow(row.id)}
                            aria-label={`Select cit.to/${row.alias}`}
                            className="mt-0.5 size-4 cursor-pointer accent-brand-700"
                          />
                        </td>
                      ) : null}
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex min-w-0 items-center gap-1">
                          <a
                            href={`https://cit.to/${row.alias}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="group/link inline-flex max-w-full items-baseline text-[13.5px] leading-tight"
                          >
                            <span className="shrink-0 text-ink-soft/60">cit.to/</span>
                            <span className="truncate font-medium text-ink decoration-brand-300 decoration-1 underline-offset-[3px] group-hover/link:underline">
                              {row.alias}
                            </span>
                          </a>
                          {canManage ? (
                            <span className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                              <CopyShortLinkButton alias={row.alias} />
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {row.author ? (
                          <div className="flex min-w-0 items-center gap-2">
                            <UserAvatar
                              name={row.author.name}
                              email={row.author.email ?? undefined}
                              picture={row.author.picture}
                              className="size-6 text-[10px]"
                            />
                            <span className="truncate text-[12.5px] text-ink" title={row.author.name}>
                              {row.author.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-ink-soft/35">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex min-w-0 items-center gap-1">
                          <div className="min-w-0 flex-1">
                            <LinkPreview value={row.value} />
                          </div>
                          <span className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            <CopyButton value={row.value} />
                          </span>
                        </div>
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-[12.5px] text-ink-soft">
                        {row.start_date ? (
                          formatDate(row.start_date)
                        ) : (
                          <span className="text-ink-soft/35">—</span>
                        )}
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-[12.5px] text-ink-soft">
                        {row.end_date ? (
                          formatDate(row.end_date)
                        ) : (
                          <span className="text-ink-soft/35">—</span>
                        )}
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-right text-[13px] text-ink">
                        {row.hits_30d > 0 ? (
                          row.hits_30d.toLocaleString('en-GB')
                        ) : (
                          <span className="text-ink-soft/35">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge alias={row} />
                      </td>
                      {canManage ? (
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            <Link
                              href={`/dashboard/stats?alias=${encodeURIComponent(row.alias)}`}
                              aria-label={`Statistics for ${row.alias}`}
                              title="Statistics"
                              className={ghostButtonClass}
                            >
                              <BarChart3 className="size-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEdit(row)}
                              aria-label={`Edit ${row.alias}`}
                              title="Edit"
                              className={ghostButtonClass}
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            {row.can_delete !== false ? (
                              <button
                                type="button"
                                onClick={() => setDeleting(row)}
                                aria-label={`Delete ${row.alias}`}
                                title="Delete"
                                className={cn(ghostButtonClass, 'hover:bg-rose-50 hover:text-rose-600')}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-line/70 md:hidden">
              {visible.map((row) => (
                <div key={row.id} className="p-3.5">
                  <div className="flex items-start gap-2.5">
                    {canManage ? (
                      <input
                        type="checkbox"
                        checked={selected.includes(row.id)}
                        onChange={() => toggleRow(row.id)}
                        aria-label={`Select cit.to/${row.alias}`}
                        className="mt-1 size-4 shrink-0 cursor-pointer accent-brand-700"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13.5px] leading-tight">
                            <span className="text-ink-soft/60">cit.to/</span>
                            <span className="font-medium text-ink">{row.alias}</span>
                          </p>
                          <div className="mt-1.5">
                            <LinkPreview value={row.value} />
                          </div>
                        </div>
                        <StatusBadge alias={row} />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          {row.author ? (
                            <p className="mb-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-ink-soft/80">
                              <UserAvatar
                                name={row.author.name}
                                email={row.author.email ?? undefined}
                                picture={row.author.picture}
                                className="size-5 text-[9px]"
                              />
                              <span className="truncate">{row.author.name}</span>
                            </p>
                          ) : null}
                          <p className="tnum text-[12px] text-ink-soft/80">
                            {formatDate(row.start_date)} → {formatDate(row.end_date)}
                          </p>
                          <p className="tnum mt-0.5 text-[12px] text-ink-soft/80">
                            {row.hits_30d.toLocaleString('en-GB')} hits · 30d
                          </p>
                        </div>
                        {canManage ? (
                          <div className="flex shrink-0 items-center gap-0.5">
                            <CopyShortLinkButton alias={row.alias} />
                            <CopyButton value={row.value} />
                            <button
                              type="button"
                              onClick={() => openEdit(row)}
                              aria-label={`Edit ${row.alias}`}
                              className={ghostButtonClass}
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            {row.can_delete !== false ? (
                              <button
                                type="button"
                                onClick={() => setDeleting(row)}
                                aria-label={`Delete ${row.alias}`}
                                className={cn(ghostButtonClass, 'hover:bg-rose-50 hover:text-rose-600')}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-col gap-2.5 border-t border-line bg-canvas/40 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="tnum text-[12.5px] text-ink-soft/90">
            Showing {from}–{to} of {total} {total === 1 ? 'link' : 'links'}
          </p>

          <nav
            aria-label="Pagination"
            className="flex items-center divide-x divide-line overflow-hidden rounded-lg border border-line bg-surface"
          >
            {query.page > 1 ? (
              <Link
                href={hrefWith({ ...query, page: query.page - 1 })}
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
                  href={hrefWith({ ...query, page })}
                  className="tnum px-2.5 py-1.5 text-[12.5px] text-ink-soft transition hover:bg-canvas hover:text-ink"
                >
                  {page}
                </Link>
              ),
            )}

            {query.page < totalPages ? (
              <Link
                href={hrefWith({ ...query, page: query.page + 1 })}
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

      <AliasFormDialog
        open={formOpen}
        alias={editing}
        onOpenChange={setFormOpen}
        onSaved={() => {
          setRemoved([]);
          router.refresh();
        }}
      />

      <DeleteAliasDialog
        alias={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onDeleted={(id) => {
          setRemoved((current) => [...current, id]);
          setDeleting(null);
          router.refresh();
        }}
      />

      <ExtendExpiryDialog
        open={extendOpen}
        rows={selectedRows}
        onOpenChange={setExtendOpen}
        onDone={(updatedIds) => {
          const updated = new Set(updatedIds);
          setSelected((current) => current.filter((id) => !updated.has(id)));
          setExtendOpen(false);
          router.refresh();
        }}
      />

      <BulkDeleteDialog
        open={bulkDeleteOpen}
        rows={selectedRows}
        onOpenChange={setBulkDeleteOpen}
        onDeleted={(ids) => {
          const deleted = new Set(ids);
          setRemoved((current) => [...current, ...ids]);
          setSelected((current) => current.filter((id) => !deleted.has(id)));
          setBulkDeleteOpen(false);
          router.refresh();
        }}
      />
    </section>
  );
}
