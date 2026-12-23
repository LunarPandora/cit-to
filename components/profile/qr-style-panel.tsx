'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/cn';
import {
  DEFAULT_QR_STYLE,
  QR_SHAPES,
  type QrStyle,
} from '@/lib/qr-style-shared';
import {
  cardClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/lib/styles';

const DARK_PRESETS = [
  { label: 'Brand', value: '#800507' },
  { label: 'Ink', value: '#111827' },
  { label: 'Navy', value: '#1d4ed8' },
  { label: 'Forest', value: '#047857' },
  { label: 'Purple', value: '#6d28d9' },
];

const LIGHT_PRESETS = [
  { label: 'White', value: '#ffffff' },
  { label: 'Cream', value: '#faf7f2' },
  { label: 'Soft gray', value: '#f3f4f6' },
];

function Swatch({
  label,
  value,
  active,
  disabled,
  onPick,
}: {
  label: string;
  value: string;
  active: boolean;
  disabled: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={`Use ${label}`}
      aria-pressed={active}
      disabled={disabled}
      onClick={() => onPick(value)}
      style={{ backgroundColor: value }}
      className={cn(
        'size-6 rounded-full ring-1 ring-line transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50',
        active && 'ring-2 ring-brand-400 ring-offset-1',
      )}
    />
  );
}

export function QrStylePanel({
  initialStyle,
  canEdit,
}: {
  initialStyle: QrStyle;
  canEdit: boolean;
}) {
  const [style, setStyle] = useState<QrStyle>(initialStyle);
  const [busy, setBusy] = useState(false);

  const previewSrc = useMemo(() => {
    const params = new URLSearchParams({
      dark: style.dark,
      light: style.light,
      shape: style.shape,
      margin: String(style.margin),
      size: '196',
    });
    return `/api/qr/preview?${params.toString()}`;
  }, [style]);

  async function save() {
    setBusy(true);
    try {
      const response = await fetch('/api/qr-style', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(style),
      });
      const data = (await response.json().catch(() => ({}))) as {
        style?: QrStyle;
        error?: string;
      };

      if (!response.ok) {
        toast.error(data.error ?? 'Could not save the QR style.');
        return;
      }

      if (data.style) setStyle(data.style);
      toast.success('QR style saved');
    } catch {
      toast.error('Could not save the QR style.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cn(cardClass, 'p-5')}>
      <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">
        QR code style
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
        Choose the colors, module shape and quiet zone for your QR codes. Every QR code you
        preview or download uses this style.
      </p>

      {!canEdit ? (
        <p className="mt-4 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-amber-800">
          Your account is waiting for admin approval. You can preview a style, but you cannot
          save it yet.
        </p>
      ) : null}

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_auto]">
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <div>
            <p className={labelClass}>Shape</p>
            <div
              role="group"
              aria-label="QR module shape"
              className="grid grid-cols-3 gap-1.5 rounded-[10px] border border-line bg-canvas/60 p-1"
            >
              {QR_SHAPES.map((option) => {
                const active = style.shape === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    disabled={!canEdit}
                    onClick={() => setStyle((current) => ({ ...current, shape: option.value }))}
                    className={cn(
                      'rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-55',
                      active
                        ? 'bg-surface text-brand-800 shadow-sm ring-1 ring-line'
                        : 'text-ink-soft hover:text-ink',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="qr-margin">
              Quiet zone
            </label>
            <div className="flex h-10 items-center gap-3">
              <input
                id="qr-margin"
                type="range"
                min={0}
                max={4}
                step={1}
                value={style.margin}
                disabled={!canEdit}
                onChange={(event) =>
                  setStyle((current) => ({ ...current, margin: Number(event.target.value) }))
                }
                className="w-full accent-brand-700 disabled:cursor-not-allowed disabled:opacity-55"
              />
              <span className="tnum w-16 shrink-0 text-right text-[12.5px] text-ink-soft">
                {style.margin} {style.margin === 1 ? 'module' : 'modules'}
              </span>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="qr-dark">
              Foreground
            </label>
            <div className="flex h-10 items-center gap-2">
              <input
                id="qr-dark"
                type="color"
                value={style.dark}
                disabled={!canEdit}
                onChange={(event) =>
                  setStyle((current) => ({ ...current, dark: event.target.value }))
                }
                className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-line bg-surface p-1 disabled:cursor-not-allowed disabled:opacity-55"
              />
              <div className="flex items-center gap-1.5">
                {DARK_PRESETS.map((preset) => (
                  <Swatch
                    key={preset.value}
                    label={preset.label}
                    value={preset.value}
                    active={style.dark === preset.value}
                    disabled={!canEdit}
                    onPick={(value) => setStyle((current) => ({ ...current, dark: value }))}
                  />
                ))}
              </div>
              <span className="ml-auto font-mono text-[11.5px] text-ink-soft">{style.dark}</span>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="qr-light">
              Background
            </label>
            <div className="flex h-10 items-center gap-2">
              <input
                id="qr-light"
                type="color"
                value={style.light}
                disabled={!canEdit}
                onChange={(event) =>
                  setStyle((current) => ({ ...current, light: event.target.value }))
                }
                className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-line bg-surface p-1 disabled:cursor-not-allowed disabled:opacity-55"
              />
              <div className="flex items-center gap-1.5">
                {LIGHT_PRESETS.map((preset) => (
                  <Swatch
                    key={preset.value}
                    label={preset.label}
                    value={preset.value}
                    active={style.light === preset.value}
                    disabled={!canEdit}
                    onPick={(value) => setStyle((current) => ({ ...current, light: value }))}
                  />
                ))}
              </div>
              <span className="ml-auto font-mono text-[11.5px] text-ink-soft">{style.light}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="rounded-2xl border border-line bg-white p-3 shadow-sm">
            <img
              key={previewSrc}
              src={previewSrc}
              alt="QR code style preview"
              width={196}
              height={196}
              className="size-[196px] rounded-lg"
            />
          </div>
          <p className="text-[11.5px] text-ink-soft/80">Preview · cit.to/your-link</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line/70 pt-4">
        <button
          type="button"
          onClick={save}
          disabled={!canEdit || busy}
          className={primaryButtonClass}
        >
          <Save className="size-4" />
          {busy ? 'Saving…' : 'Save style'}
        </button>
        <button
          type="button"
          onClick={() => setStyle({ ...DEFAULT_QR_STYLE })}
          disabled={!canEdit || busy}
          className={secondaryButtonClass}
        >
          <RotateCcw className="size-4" />
          Reset
        </button>
        <p className="text-[12px] text-ink-soft">
          Scans still count in Channels as <span className="font-medium text-ink">qr</span>.
        </p>
      </div>
    </section>
  );
}
