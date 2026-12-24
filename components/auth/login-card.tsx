'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KeyRound, Mail } from 'lucide-react';

import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/cn';
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from '@/lib/styles';

const SSO_ERRORS: Record<string, string> = {
  sso_cancelled: 'Google sign-in was cancelled.',
  sso_state: 'That sign-in attempt expired. Please try again.',
  sso_domain: 'Only Calvin Institute of Technology accounts can sign in.',
  sso_exchange: 'Google accepted the sign-in but the token exchange failed. Try again, or use your password.',
  sso_unreachable: 'Could not reach Google. Check your connection and try again.',
  sso_invalid: 'Google returned an identity we could not verify.',
  sso_no_email: 'Google did not share an email address for that account.',
  sso_unverified: 'That Google account has an unverified email address.',
  sso_not_configured: 'Google sign-in is not configured on this deployment yet.',
  sso_api: 'Google accepted the sign-in, but the cit.to API did not return an access token. Try again, or use your email and password.',
};

const fieldClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-4 text-[15px] text-ink shadow-[0_1px_2px_rgba(63,62,65,0.03)] outline-none transition placeholder:text-ink-soft/45 hover:border-ink-soft/25 focus:border-brand-400 focus:ring-4 focus:ring-brand-100/70';

const fieldLabelClass = 'mb-2 block text-[13px] font-semibold tracking-[-0.005em] text-ink';

const googleButtonClass =
  'inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-4 text-[15px] font-medium text-ink shadow-[0_1px_2px_rgba(63,62,65,0.04)] transition hover:border-brand-200 hover:bg-brand-50/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60';

const primaryActionClass =
  'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(128,5,7,0.5),0_1px_2px_rgba(128,5,7,0.3)] transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60';

const quietActionClass =
  'inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-line/90 bg-surface/70 px-4 text-[14.5px] font-medium text-ink transition hover:border-brand-200 hover:bg-surface hover:text-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" className="size-[18px]" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.79 2.72v2.26h2.9c1.7-1.56 2.69-3.87 2.69-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7a5.4 5.4 0 0 1 0-3.4V4.97H.96a9 9 0 0 0 0 8.06l2.99-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.97l2.99 2.33C4.66 5.17 6.65 3.58 9 3.58Z"
      />
    </svg>
  );
}

export function LoginCard({
  next,
  errorCode,
  expired,
  changed,
  googleEnabled,
  passwordEnabled,
  demoEnabled,
  resetEnabled,
}: {
  next: string;
  errorCode: string | null;
  expired: boolean;
  changed: boolean;
  googleEnabled: boolean;
  passwordEnabled: boolean;
  demoEnabled: boolean;
  resetEnabled: boolean;
}) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(!googleEnabled && passwordEnabled);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(errorCode ? (SSO_ERRORS[errorCode] ?? 'Sign-in failed. Please try again.') : null);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const [expiredOpen, setExpiredOpen] = useState(expired);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  const destination = next || '/dashboard';

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? 'Sign-in failed. Check your details and try again.');
        return;
      }

      router.replace(destination);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function demoSignIn() {
    setDemoBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/demo', { method: 'POST' });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Demo sign-in is unavailable.');
        return;
      }
      router.replace('/dashboard');
      router.refresh();
    } finally {
      setDemoBusy(false);
    }
  }

  async function requestReset(event: React.FormEvent) {
    event.preventDefault();
    setResetBusy(true);
    setResetError(null);
    setResetMessage(null);

    try {
      const response = await fetch('/api/auth/password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        setResetError(data.error ?? 'Could not request a reset.');
        return;
      }
      setResetMessage(data.message ?? 'Check your inbox for the reset link.');
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-canvas lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <section className="relative isolate overflow-hidden bg-[linear-gradient(155deg,#800507_0%,#64070a_56%,#4a090b_100%)] px-6 pb-10 pt-6 text-white sm:px-10 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:px-14 lg:py-12 xl:px-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-32 -top-28 size-[26rem] rounded-full border border-white/10" />
          <div className="absolute -right-16 -top-12 size-[18rem] rounded-full border border-white/[0.08]" />
        </div>

        <div className="relative flex items-center gap-4">
          <img
            src="/images/CIT-Logo-landscape-white.png"
            alt="Calvin Institute of Technology"
            className="h-8 w-auto sm:h-9 lg:h-10"
          />
          <span aria-hidden="true" className="h-6 w-px bg-white/25" />
          <span className="font-display text-lg font-bold tracking-[-0.02em] sm:text-[19px]">
            cit.to
          </span>
        </div>

        <div className="relative mt-12 max-w-[31rem] lg:my-10 lg:mt-0">
          <h1 className="max-w-[12.5ch] text-balance font-display text-[2.2rem] font-semibold leading-[0.98] tracking-[-0.04em] text-white sm:text-[2.6rem] lg:text-[3.5rem] xl:text-[4rem]">
            Every campus link gets a short address.
          </h1>
          <p className="mt-5 max-w-[32ch] text-[15px] leading-relaxed text-white/70 sm:text-base">
            Create aliases, schedule registration windows, and retire links when their work is
            done.
          </p>

          <div className="mt-9 hidden max-w-[24rem] lg:block">
            <div className="rounded-2xl border border-white/15 bg-brand-900/45 p-1.5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)]">
              <div className="rounded-[14px] bg-brand-800/40 px-4 pb-4 pt-3.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                    cit.to<span className="text-white/45">/</span>example
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-300/15 px-2.5 py-1 text-[11px] font-medium text-emerald-100 ring-1 ring-emerald-200/20">
                    <span className="size-1.5 rounded-full bg-emerald-300" />
                    Active
                  </span>
                </div>
                <div className="mt-3.5 border-t border-white/10 pt-3">
                  <p className="text-[11px] font-medium text-white/50">Redirects to</p>
                  <p className="mt-1 truncate font-mono text-[11px] text-white/70">
                    example.com/your-long-link
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="relative hidden text-[12px] tracking-[0.01em] text-white/50 lg:block">
          Calvin Institute of Technology · cit.to
        </p>
      </section>

      <section className="flex flex-1 flex-col px-5 py-10 sm:px-10 sm:py-14 lg:min-h-dvh lg:justify-center lg:px-14 lg:py-16 xl:px-20">
        <div className="mx-auto w-full max-w-[26.5rem] animate-page-in">
          <h2 className="font-display text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.035em] text-ink">
            Sign in
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            Use your Calvin Google account, or the password on your legacy account.
          </p>

          {changed ? (
            <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13.5px] leading-relaxed text-emerald-800">
              Password updated. Sign in with your new password.
            </p>
          ) : null}

          <div className="mt-7 space-y-3">
            {googleEnabled ? (
              <a
                href={`/api/auth/google/start${next ? `?next=${encodeURIComponent(next)}` : ''}`}
                className={googleButtonClass}
              >
                <GoogleIcon />
                Continue with Google
              </a>
            ) : (
              <div>
                <button type="button" disabled className={googleButtonClass}>
                  <GoogleIcon />
                  Continue with Google
                </button>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                  Google sign-in is waiting on the OAuth client. Use your email and password below
                  for now.
                </p>
              </div>
            )}
          </div>

          {passwordEnabled ? (
            <>
              <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[12px] font-medium text-ink-soft">or</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              {showPassword ? (
                <form onSubmit={signIn} className="space-y-4">
                  <div>
                    <label className={fieldLabelClass} htmlFor="email">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="username"
                      placeholder="name@calvin.ac.id"
                      className={fieldClass}
                      required
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-baseline justify-between gap-3">
                      <label className={cn(fieldLabelClass, 'mb-0')} htmlFor="password">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(email);
                          setResetError(null);
                          setResetMessage(null);
                          setResetOpen(true);
                        }}
                        className="rounded text-[12.5px] font-medium leading-tight text-brand-700 transition hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="current-password"
                      className={fieldClass}
                      required
                    />
                  </div>

                  {error ? (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13.5px] leading-relaxed text-rose-700">
                      {error}
                    </p>
                  ) : null}

                  <button type="submit" disabled={busy} className={primaryActionClass}>
                    {busy ? 'Signing in…' : 'Sign in'}
                  </button>
                </form>
              ) : (
                <div className="space-y-3">
                  {error ? (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13.5px] leading-relaxed text-rose-700">
                      {error}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setShowPassword(true)}
                    className={quietActionClass}
                  >
                    <KeyRound className="size-4" />
                    Sign in with email and password
                  </button>
                </div>
              )}
            </>
          ) : null}

          {demoEnabled ? (
            <div className="mt-8 border-t border-line pt-5">
              <button
                type="button"
                onClick={demoSignIn}
                disabled={demoBusy}
                className="inline-flex items-center rounded-lg text-[13.5px] font-semibold text-brand-700 underline decoration-brand-200 decoration-1 underline-offset-4 transition hover:decoration-brand-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {demoBusy ? 'Opening demo…' : 'Explore with demo data'}
              </button>
              <p className="mt-2 max-w-sm text-[12.5px] leading-relaxed text-ink-soft">
                Opens the dashboard with seeded links. Nothing is written to the real API.
              </p>
            </div>
          ) : null}

        </div>
      </section>

      <Modal
        open={expiredOpen}
        onOpenChange={setExpiredOpen}
        title="You were signed out"
        description="You were inactive for too long, so we ended your session to keep your account safe."
        footer={
          <button type="button" onClick={() => setExpiredOpen(false)} className={primaryButtonClass}>
            Sign in again
          </button>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink-soft">
          Sign in again to continue where you left off.
        </p>
      </Modal>

      <Modal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset your password"
        description="We send the request to the legacy account service."
      >
        {resetMessage ? (
          <div className="space-y-4">
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {resetMessage}
            </p>
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className={cn(primaryButtonClass, 'w-full')}
            >
              Done
            </button>
          </div>
        ) : resetEnabled ? (
          <form onSubmit={requestReset} className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="reset-email">
                Account email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft/70" />
                <input
                  id="reset-email"
                  type="email"
                  value={resetEmail}
                  onChange={(event) => setResetEmail(event.target.value)}
                  className={cn(inputClass, 'pl-9')}
                  required
                />
              </div>
            </div>

            {resetError ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {resetError}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                className={secondaryButtonClass}
              >
                Cancel
              </button>
              <button type="submit" disabled={resetBusy} className={primaryButtonClass}>
                {resetBusy ? 'Sending…' : 'Send reset link'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
              This build runs on demo data, so no reset email is sent. Switch
              <span className="mx-1 font-mono text-xs">DATA_SOURCE</span>
              to <span className="mx-1 font-mono text-xs">api</span> to use the real account
              service.
            </p>
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className={cn(primaryButtonClass, 'w-full')}
            >
              Close
            </button>
          </div>
        )}
      </Modal>
    </main>
  );
}
