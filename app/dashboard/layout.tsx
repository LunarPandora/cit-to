import { redirect } from 'next/navigation';
import { Ban } from 'lucide-react';

import { SignOutButton } from '@/components/auth/sign-out-button';
import { DashboardShell } from '@/components/dashboard/shell';
import { getSessionAccess } from '@/lib/access';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard');

  const access = await getSessionAccess(session);

  if (access.role === 'denied') {
    return (
      <main className="grid min-h-dvh place-items-center px-5 py-12">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-card">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-rose-50 text-rose-700">
            <Ban className="size-5" />
          </span>
          <h1 className="mt-4 font-display text-[22px] font-bold tracking-[-0.02em] text-ink">
            Access denied
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
            An admin denied access for {access.user.email}. Ask a cit.to admin if you think this
            is a mistake.
          </p>
          <div className="mt-5 flex justify-center">
            <SignOutButton />
          </div>
        </div>
      </main>
    );
  }

  return (
    <DashboardShell
      accessRole={access.role}
      user={{
        name: session.name,
        email: session.email,
        picture: access.user.picture ?? session.picture ?? null,
        role: session.role,
        provider: session.provider,
      }}
    >
      {children}
    </DashboardShell>
  );
}
