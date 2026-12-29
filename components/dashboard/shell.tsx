'use client';

import { Bell, Info, LayoutList, Mail, ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { BrandMark } from '@/components/brand-mark';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { UserAvatar } from '@/components/ui/user-avatar';
import { roleLabel, type AccessRole } from '@/lib/access-shared';
import { cn } from '@/lib/cn';
import { metaLabelClass } from '@/lib/styles';
import { NotificationBell } from './notification-bell';
import { PageTransition } from './page-transition';

const NAV = [
  { href: '/dashboard', label: 'Short links', icon: LayoutList },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell },
  { href: '/dashboard/profile', label: 'Profile', icon: UserRound },
];

const ADMIN_NAV = { href: '/dashboard/admin', label: 'Admin', icon: ShieldCheck };

const PROVIDER_LABEL: Record<string, string> = {
  google: 'Google SSO',
  password: 'Email & password',
  demo: 'Demo session',
};

const IT_INFRASTRUCTURE_EMAIL = 'it@calvin.ac.id';

export function DashboardShell({
  children,
  user,
  accessRole,
}: {
  children: React.ReactNode;
  user: { name: string; email: string; picture?: string | null; role?: string; provider: string };
  accessRole: AccessRole;
}) {
  const pathname = usePathname();
  const nav = accessRole === 'admin' ? [...NAV, ADMIN_NAV] : NAV;
  const notificationsOpen = pathname.startsWith('/dashboard/notifications');
  const isPending = accessRole === 'pending';
  const ribbonRef = useRef<HTMLDivElement>(null);
  const [ribbonHeight, setRibbonHeight] = useState(0);

  useEffect(() => {
    if (!isPending || !ribbonRef.current) {
      setRibbonHeight(0);
      return;
    }
    const ribbon = ribbonRef.current;
    const update = () => setRibbonHeight(Math.ceil(ribbon.getBoundingClientRect().height));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ribbon);
    return () => observer.disconnect();
  }, [isPending]);

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);
  const approveHref = `mailto:${IT_INFRASTRUCTURE_EMAIL}?subject=${encodeURIComponent(
    'cit.to access approval',
  )}&body=${encodeURIComponent(`Please approve cit.to access for ${user.email}.`)}`;

  return (
    <>
      {isPending ? (
        <div
          ref={ribbonRef}
          role="status"
          aria-label="Guest access"
          className="fixed inset-x-0 top-0 z-50 border-b border-amber-300/90 bg-amber-50 px-4 py-2 text-amber-950 shadow-[0_1px_2px_rgba(60,30,0,0.08)]"
        >
          <div className="mx-auto flex max-w-[80rem] flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center text-[12.5px] font-medium leading-snug">
            <Info aria-hidden className="size-4 shrink-0 text-amber-700" />
            <p>
              <span className="font-semibold">Guest access.</span> Contact IT Infrastructure to
              approve your cit.to account.
            </p>
            <a
              href={approveHref}
              className="inline-flex items-center gap-1 font-semibold text-brand-800 underline underline-offset-2 hover:text-brand-900"
            >
              <Mail aria-hidden className="size-3.5" />
              Email IT Infrastructure
            </a>
          </div>
        </div>
      ) : null}

      <div
        className="min-h-dvh lg:flex"
        style={isPending ? { paddingTop: ribbonHeight } : undefined}
      >
        <aside
          className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex"
          style={
            isPending
              ? { top: ribbonHeight, height: `calc(100dvh - ${ribbonHeight}px)` }
              : undefined
          }
        >
        <div className="flex items-center gap-2 px-4 pb-5 pt-5">
          <BrandMark showTagline={false} />
          <NotificationBell align="left" className="ml-auto" quiet={notificationsOpen} />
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
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors duration-150',
                  active
                    ? 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100'
                    : 'text-ink-soft hover:bg-canvas/60 hover:text-ink',
                )}
              >
                <Icon className="size-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

        </nav>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2.5 rounded-xl px-1 py-1.5">
            <UserAvatar
              name={user.name}
              email={user.email}
              picture={user.picture ?? null}
              className="size-8"
            />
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
        <header
          className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5 lg:hidden"
          style={isPending ? { top: ribbonHeight } : undefined}
        >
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
            <NotificationBell align="right" quiet={notificationsOpen} />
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
    </>
  );
}
