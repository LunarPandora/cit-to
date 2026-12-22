import { redirect } from 'next/navigation';

import { DashboardShell } from '@/components/dashboard/shell';
import { isDemoSource } from '@/lib/env';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard');

  return (
    <DashboardShell
      isDemo={isDemoSource}
      user={{
        name: session.name,
        email: session.email,
        role: session.role,
        provider: session.provider,
      }}
    >
      {children}
    </DashboardShell>
  );
}
