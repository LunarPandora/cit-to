'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

import { UserAvatar } from '@/components/ui/user-avatar';
import { cn } from '@/lib/cn';
import {
  cardClass,
  controlClass,
  hintClass,
  inputClass,
  labelClass,
  metaLabelClass,
  primaryButtonClass,
} from '@/lib/styles';

const PROVIDER_LABEL: Record<string, string> = {
  google: 'Google SSO',
  password: 'Email and password',
  demo: 'Demo session',
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-line/80 py-2.5 last:border-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <dt className={metaLabelClass}>{label}</dt>
      <dd className="truncate text-[13px] text-ink">{value}</dd>
    </div>
  );
}

export function ProfilePanels({
  name,
  email,
  picture,
  role,
  accessLabel,
  provider,
  canChangePassword,
}: {
  name: string;
  email: string;
  picture?: string | null;
  role: string | null;
  accessLabel: string;
  provider: string;
  canChangePassword: boolean;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (next.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (next !== confirm) {
      setError('The new passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/auth/password/change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? 'Could not update your password.');
        return;
      }

      toast.success('Password updated');
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={cn(cardClass, 'p-5')}>
        <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">Identity</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
          Read-only details from your account.
        </p>

        <div className="mt-4 flex items-center gap-3 rounded-xl border border-line/70 bg-canvas/50 p-3">
          <UserAvatar name={name} email={email} picture={picture} className="size-12 text-[14px]" />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-bold tracking-[-0.01em] text-ink">
              {name}
            </p>
            <p className="truncate text-[12.5px] text-ink-soft">{email}</p>
          </div>
        </div>

        <dl className="mt-3">
          <Row label="Access role" value={role ?? 'Not reported by the API'} />
          <Row label="cit.to access" value={accessLabel} />
          <Row label="Sign-in method" value={PROVIDER_LABEL[provider] ?? provider} />
        </dl>

        <p className="mt-4 flex items-start gap-2 rounded-[10px] border border-line/70 bg-canvas/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">
          <ShieldCheck className="mt-px size-3.5 shrink-0 text-brand-700" />
          Name, email and role come from the HR directory. Ask IT if any of them look wrong — they
          cannot be edited here.
        </p>
      </section>

      <section className={cn(cardClass, 'p-5')}>
        <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">
          Update password
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
          Changing it signs you out of this session.
        </p>

        {done ? (
          <div className="mt-5 space-y-3">
            <p className="flex items-center gap-2 rounded-[10px] border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] text-emerald-800">
              <CheckCircle2 className="size-3.5 shrink-0" />
              Password updated. You have been signed out.
            </p>
            <Link href="/login?changed=1" className={cn(primaryButtonClass, 'w-full')}>
              Sign in again
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <div>
              <label className={labelClass} htmlFor="current">
                Current password
              </label>
              <input
                id="current"
                type="password"
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
                autoComplete="current-password"
                className={inputClass}
                disabled={!canChangePassword}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="next">
                  New password
                </label>
                <input
                  id="next"
                  type="password"
                  value={next}
                  onChange={(event) => setNext(event.target.value)}
                  autoComplete="new-password"
                  className={controlClass}
                  disabled={!canChangePassword}
                  required
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="confirm">
                  Confirm
                </label>
                <input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  autoComplete="new-password"
                  className={controlClass}
                  disabled={!canChangePassword}
                  required
                />
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-800"
              >
                {error}
              </p>
            ) : null}

            {canChangePassword ? (
              <button type="submit" disabled={busy} className={cn(primaryButtonClass, 'w-full')}>
                {busy ? 'Updating…' : 'Update password'}
              </button>
            ) : (
              <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-amber-800">
                {provider === 'google'
                  ? 'Password changes still go through the legacy account service. Sign out and sign in with your email and password to change it.'
                  : 'This demo session has no API account, so password changes are disabled.'}
              </p>
            )}

            <p className={hintClass}>
              Forgot the current one? Use{' '}
              <Link href="/login" className="font-medium text-brand-700 hover:underline">
                Forgot password
              </Link>{' '}
              on the sign-in screen.
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
