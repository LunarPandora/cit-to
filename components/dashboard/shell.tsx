'use client';

import { Bell, LayoutList, ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);


  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5 lg:hidden">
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
  );
}
