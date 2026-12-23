'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Modal } from '@/components/ui/modal';
import { dayKey } from '@/lib/date';
import type { AliasRow } from '@/lib/aliases-view';
import {
  controlClass,
  hintClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/lib/styles';

const dangerButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-[10px] bg-rose-600 px-4 py-2 text-[14px] font-medium text-white shadow-[0_1px_2px_rgba(190,18,60,0.25)] transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose-200 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-10';

export function ExtendExpiryDialog({
  open,
  rows,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  rows: AliasRow[];
  onOpenChange: (open: boolean) => void;
  onDone: (updatedIds: number[]) => void;
}) {
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDate('');
    setProgress(0);
    setError(null);
  }, [open]);

  const today = dayKey();
  const tooEarly = Boolean(date) && rows.some((row) => row.start_date && date < row.start_date);

  async function confirm() {
    if (!date) {
      setError('Pick a new expiry date.');
      return;
    }
    if (tooEarly) {
      setError('The new expiry date must be on or after every selected link start date.');
      return;
    }

    setBusy(true);
    setError(null);
    const updatedIds: number[] = [];
    const failures: string[] = [];

    for (const [index, row] of rows.entries()) {
      setProgress(index + 1);
      try {
        const response = await fetch(`/api/urls/${row.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            alias: row.alias,
            value: row.value,
            start_date: row.start_date || null,
            end_date: date,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          failures.push(`${row.alias}: ${data.error ?? 'update failed'}`);
          continue;
        }
        updatedIds.push(row.id);
      } catch {
        failures.push(`${row.alias}: network error`);
      }
    }

    setBusy(false);
    if (updatedIds.length > 0) {
      toast.success(
        `Updated expiry for ${updatedIds.length} ${updatedIds.length === 1 ? 'link' : 'links'}`,
      );
    }
    if (failures.length > 0) {
      toast.error(`${failures.length} ${failures.length === 1 ? 'link' : 'links'} could not be updated`, {
        description: failures.slice(0, 2).join(' · '),
      });
    }
    onDone(updatedIds);
    onOpenChange(false);
  }

  const count = rows.length;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Extend expiry"
      description={
        count > 0
          ? `Sets one new expiry date for ${count} selected ${count === 1 ? 'link' : 'links'}. Start dates and destinations stay the same.`
          : ''
      }
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={secondaryButtonClass}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            className={primaryButtonClass}
            disabled={busy || count === 0}
          >
            {busy ? `Updating ${progress}/${count}…` : `Update ${count} ${count === 1 ? 'link' : 'links'}`}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label className={labelClass} htmlFor="bulk-end-date">
            New expiry date
          </label>
          <input
            id="bulk-end-date"
            type="date"
            value={date}
            min={today}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
            className={controlClass}
            disabled={busy}
          />
          <p className={hintClass}>
            The links stay live until the end of this day, UTC.
            {tooEarly ? ' This date is before a selected link starts.' : ''}
          </p>
        </div>

        <div className="max-h-36 overflow-y-auto rounded-[10px] border border-line bg-canvas/60 px-3 py-2">
          <p className={labelClass}>Selected links</p>
          <p className="break-all text-[12.5px] leading-relaxed text-ink-soft">
            {rows.map((row) => `cit.to/${row.alias}`).join(', ')}
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] leading-relaxed text-rose-800"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function BulkDeleteDialog({
  open,
  rows,
  onOpenChange,
  onDeleted,
}: {
  open: boolean;
  rows: AliasRow[];
  onOpenChange: (open: boolean) => void;
  onDeleted: (ids: number[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open) return;
    setProgress(0);
  }, [open]);

  const deletable = rows.filter((row) => row.can_delete !== false);
  const skipped = rows.length - deletable.length;

  async function confirm() {
    if (deletable.length === 0) return;
    setBusy(true);
    const deletedIds: number[] = [];
    const failures: string[] = [];

    for (const [index, row] of deletable.entries()) {
      setProgress(index + 1);
      try {
        const response = await fetch(`/api/urls/${row.id}`, { method: 'DELETE' });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          failures.push(`${row.alias}: ${data.error ?? 'delete failed'}`);
          continue;
        }
        deletedIds.push(row.id);
      } catch {
        failures.push(`${row.alias}: network error`);
      }
    }

    setBusy(false);
    if (deletedIds.length > 0) {
      toast.success(`Deleted ${deletedIds.length} ${deletedIds.length === 1 ? 'link' : 'links'}`);
    }
    if (failures.length > 0) {
      toast.error(`${failures.length} ${failures.length === 1 ? 'link' : 'links'} could not be deleted`, {
        description: failures.slice(0, 2).join(' · '),
      });
    }
    onDeleted(deletedIds);
    onOpenChange(false);
  }

  const names = deletable.map((row) => `cit.to/${row.alias}`);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${deletable.length} ${deletable.length === 1 ? 'short link' : 'short links'}`}
      description="Deleted links stop resolving immediately. Anything already printed with them will break."
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={secondaryButtonClass}
            disabled={busy}
          >
            Keep them
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy || deletable.length === 0}
            className={dangerButtonClass}
          >
            {busy
              ? `Deleting ${progress}/${deletable.length}…`
              : `Delete ${deletable.length} ${deletable.length === 1 ? 'link' : 'links'}`}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="max-h-40 overflow-y-auto rounded-[10px] border border-line bg-canvas/60 px-3 py-2.5">
          <p className={labelClass}>Links to delete</p>
          <p className="break-all text-[12.5px] leading-relaxed text-ink">{names.join(', ')}</p>
        </div>

        {skipped > 0 ? (
          <p className="rounded-[10px] border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[12.5px] leading-relaxed text-amber-900">
            {skipped} selected {skipped === 1 ? 'link was' : 'links were'} added by another user and
            will be skipped. Standard users can only delete links they added.
          </p>
        ) : null}

      </div>
    </Modal>
  );
}
