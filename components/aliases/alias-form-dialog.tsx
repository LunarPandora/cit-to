'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { DestinationPreview } from '@/components/ui/link-preview';
import { Modal } from '@/components/ui/modal';
import type { Alias } from '@/lib/repo/types';
import {
  controlClass,
  hintClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/lib/styles';

type FormState = { alias: string; value: string; start_date: string; end_date: string };

const EMPTY: FormState = { alias: '', value: '', start_date: '', end_date: '' };

export function AliasFormDialog({
  open,
  alias,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  alias: Alias | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const editing = Boolean(alias);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(
      alias
        ? {
            alias: alias.alias,
            value: alias.value,
            start_date: alias.start_date ?? '',
            end_date: alias.end_date ?? '',
          }
        : EMPTY,
    );
  }, [open, alias]);

  function update(key: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(editing ? `/api/urls/${alias?.id}` : '/api/urls', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alias: form.alias,
          value: form.value,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? 'Could not save that short link.');
        return;
      }

      toast.success(editing ? 'Short link updated' : 'Short link created');
      onOpenChange(false);
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit short link' : 'New short link'}
      description={
        editing
          ? 'Changes go live as soon as you save.'
          : 'Pick an alias that reads well out loud, then point it somewhere useful.'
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
          <button type="submit" form="alias-form" className={primaryButtonClass} disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create link'}
          </button>
        </>
      }
    >
      <form id="alias-form" onSubmit={submit} className="space-y-4">
        <div>
          <label className={labelClass} htmlFor="alias">
            Short URL
          </label>
          <div className="flex h-11 items-stretch overflow-hidden rounded-[10px] border border-line bg-surface transition focus-within:border-brand-300 focus-within:ring-[3px] focus-within:ring-brand-100/80 sm:h-10">
            <span className="flex select-none items-center border-r border-line bg-canvas/70 px-2.5 text-[13px] text-ink-soft">
              cit.to/
            </span>
            <input
              id="alias"
              value={form.alias}
              onChange={(event) => update('alias', event.target.value)}
              placeholder="openhouse"
              autoComplete="off"
              spellCheck={false}
              className="w-full border-0 bg-transparent px-2.5 text-[16px] text-ink outline-none placeholder:text-ink-soft/50 sm:text-[14px]"
              required
            />
          </div>
          <p className={hintClass}>
            Letters, numbers, hyphens, dots and underscores. Case does not matter.
          </p>
        </div>

        <div>
          <label className={labelClass} htmlFor="value">
            Destination
          </label>
          <input
            id="value"
            value={form.value}
            onChange={(event) => update('value', event.target.value)}
            placeholder="https://calvin.ac.id/openhouse"
            inputMode="url"
            className={controlClass}
            required
          />
          <DestinationPreview value={form.value} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="start_date">
              Starts
              <span className="ml-1 normal-case tracking-normal text-ink-soft/50">optional</span>
            </label>
            <input
              id="start_date"
              type="date"
              value={form.start_date}
              onChange={(event) => update('start_date', event.target.value)}
              className={controlClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="end_date">
              Expires
              <span className="ml-1 normal-case tracking-normal text-ink-soft/50">optional</span>
            </label>
            <input
              id="end_date"
              type="date"
              value={form.end_date}
              onChange={(event) => update('end_date', event.target.value)}
              className={controlClass}
            />
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] leading-relaxed text-rose-800"
          >
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
