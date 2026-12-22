'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Modal } from '@/components/ui/modal';
import type { Alias } from '@/lib/repo/types';
import { labelClass, secondaryButtonClass } from '@/lib/styles';

export function DeleteAliasDialog({
  alias,
  onOpenChange,
  onDeleted,
}: {
  alias: Alias | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (id: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!alias) return;
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/urls/${alias.id}`, { method: 'DELETE' });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Could not delete that short link.');
        return;
      }
      onDeleted(alias.id);
      toast.success(`cit.to/${alias.alias} deleted`);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={Boolean(alias)}
      onOpenChange={onOpenChange}
      title="Delete short link"
      description={
        alias
          ? `cit.to/${alias.alias} stops resolving immediately. Anything already printed with it will break.`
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
            Keep it
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-rose-600 px-4 py-2 text-[14px] font-medium text-white shadow-[0_1px_2px_rgba(190,18,60,0.25)] transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose-200 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-10"
          >
            {busy ? 'Deleting…' : 'Delete link'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {alias ? (
          <div className="rounded-[10px] border border-line bg-canvas/60 px-3 py-2.5">
            <p className={labelClass}>Destination</p>
            <p className="break-all text-[13px] leading-relaxed text-ink">{alias.value}</p>
          </div>
        ) : null}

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
