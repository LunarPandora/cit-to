'use client';

import { LayoutList, ShieldCheck, UserRound } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { BrandMark } from '@/components/brand-mark';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { roleLabel, type AccessRole } from '@/lib/access-shared';
import { cn } from '@/lib/cn';
import { metaLabelClass } from '@/lib/styles';
import { PageTransition } from './page-transition';

const NAV = [
  { href: '/dashboard', label: 'Short links', icon: LayoutList },
  { href: '/dashboard/profile', label: 'Profile', icon: UserRound },
];

const ADMIN_NAV = { href: '/dashboard/admin', label: 'Admin', icon: ShieldCheck };

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

const PROVIDER_LABEL: Record<string, string> = {
  google: 'Google SSO',
  password: 'Email & password',
  demo: 'Demo session',
};

function StatusPill({ isDemo }: { isDemo: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[11px] font-medium uppercase tracking-[0.08em]',
        isDemo
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800',
      )}
    >
      <span
        className={cn('size-1.5 rounded-full', isDemo ? 'bg-amber-500' : 'bg-emerald-500')}
      />
      {isDemo ? 'Demo data' : 'Live'}
    </span>
  );
}

export function DashboardShell({
  children,
  user,
  isDemo,
  accessRole,
}: {
  children: React.ReactNode;
  user: { name: string; email: string; role?: string; provider: string };
  isDemo: boolean;
  accessRole: AccessRole;
}) {
  const pathname = usePathname();
  const nav = accessRole === 'admin' ? [...NAV, ADMIN_NAV] : NAV;

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center justify-between gap-2 px-4 pb-5 pt-5">
          <BrandMark showTagline={false} />
          <StatusPill isDemo={isDemo} />
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 px-3">
          <p className={cn(metaLabelClass, 'px-2 pb-2')}>Workspace</p>

          {nav.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition',
                  active ? 'text-brand-800' : 'text-ink-soft hover:text-ink',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-lg bg-brand-50 ring-1 ring-inset ring-brand-100"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <Icon className="relative size-4" />
                <span className="relative">{item.label}</span>
              </Link>
            );
          })}

          <div className="mt-auto mb-3 rounded-xl border border-line bg-canvas/60 p-3">
            <p className={metaLabelClass}>Data source</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              {isDemo ? 'Seeded fixtures, resets on restart.' : 'Connected to api.calvin.ac.id.'}
            </p>
          </div>
        </nav>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2.5 rounded-xl px-1 py-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-medium text-white">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium leading-tight text-ink">
                {user.name}
              </p>
              <p className="truncate text-[12px] text-ink-soft">
                {roleLabel(accessRole)} · {PROVIDER_LABEL[user.provider] ?? 'Signed in'}
              </p>
            </div>
            <SignOutButton compact className="ml-auto" />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <BrandMark showTagline={false} />
          <nav className="flex items-center gap-0.5">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  className={cn(
                    'rounded-lg p-2 transition',
                    active ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-canvas',
                  )}
                >
                  <Icon className="size-4" />
                </Link>
              );
            })}
            <SignOutButton compact />
          </nav>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <div className="mx-auto w-full max-w-[68rem]">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
