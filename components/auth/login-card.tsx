'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, KeyRound, Mail } from 'lucide-react';

import { BrandMark } from '@/components/brand-mark';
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
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" className="size-4" aria-hidden="true">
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
    <main className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 10%, rgba(255,255,255,0.5) 0, transparent 40%), radial-gradient(circle at 90% 80%, rgba(255,255,255,0.25) 0, transparent 35%)',
          }}
        />
        <div className="relative">
          <img
            src="/images/CIT-Logo-landscape-white.png"
            alt="Calvin Institute of Technology"
            className="h-11 w-auto"
          />
        </div>

        <div className="relative max-w-sm">
          <h1 className="font-display text-4xl leading-tight">
            Every campus link, in one place.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Sign in to create aliases, schedule registration windows and clean up links that have
            already done their job.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-white/70">
            {[
              'Google Workspace single sign-on',
              'Passwords stay on the server, never in the browser',
              'Nothing is public until you share the alias',
            ].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="size-1.5 rounded-full bg-white/60" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/45">
          Calvin Institute of Technology · cit.to
        </p>
      </section>

      <section className="flex min-h-dvh flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8"
          >
            <h2 className="font-display text-2xl text-ink">Sign in</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              Use your Calvin Google account, or the password on your legacy account.
            </p>

            {expired ? (
              <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
                Your session expired. Sign in again to continue.
              </p>
            ) : null}

            {changed ? (
              <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                Password updated. Sign in with your new password.
              </p>
            ) : null}

            <div className="mt-6 space-y-3">
              {googleEnabled ? (
                <a
                  href={`/api/auth/google/start${next ? `?next=${encodeURIComponent(next)}` : ''}`}
                  className={cn(secondaryButtonClass, 'w-full py-3')}
                >
                  <GoogleIcon />
                  Continue with Google
                </a>
              ) : (
                <div>
                  <button
                    type="button"
                    disabled
                    className={cn(secondaryButtonClass, 'w-full cursor-not-allowed py-3 opacity-70')}
                  >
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
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                    or
                  </span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                {showPassword ? (
                  <form onSubmit={signIn} className="space-y-4">
                    <div>
                      <label className={labelClass} htmlFor="email">
                        Email
                      </label>
                      <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="username"
                        placeholder="name@calvin.ac.id"
                        className={inputClass}
                        required
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <label className={cn(labelClass, 'mb-0')} htmlFor="password">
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
                          className="py-1.5 text-[12.5px] font-medium leading-tight text-brand-700 hover:underline"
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
                        className={inputClass}
                        required
                      />
                    </div>

                    {error ? (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                        {error}
                      </p>
                    ) : null}

                    <button
                      type="submit"
                      disabled={busy}
                      className={cn(primaryButtonClass, 'w-full py-3')}
                    >
                      {busy ? 'Signing in…' : 'Sign in'}
                      {busy ? null : <ArrowRight className="size-4" />}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    {error ? (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                        {error}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setShowPassword(true)}
                      className={cn(secondaryButtonClass, 'w-full py-3')}
                    >
                      <KeyRound className="size-4" />
                      Sign in with email and password
                    </button>
                  </div>
                )}
              </>
            ) : null}

            {demoEnabled ? (
              <div className="mt-6 border-t border-line pt-5">
                <button
                  type="button"
                  onClick={demoSignIn}
                  disabled={demoBusy}
                  className={cn(secondaryButtonClass, 'w-full')}
                >
                  {demoBusy ? 'Opening demo…' : 'Explore with demo data'}
                </button>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                  Opens the dashboard with seeded links. Nothing is written to the real API.
                </p>
              </div>
            ) : null}
          </motion.div>

          <p className="mt-6 text-center text-[12.5px] text-ink-soft">
            <Link href="/" className="font-medium text-brand-700 hover:underline">
              Back to cit.to
            </Link>
          </p>
        </div>
      </section>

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
