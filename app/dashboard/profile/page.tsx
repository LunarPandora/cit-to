import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PageHeader } from '@/components/dashboard/page-header';
import { ProfilePanels } from '@/components/profile/profile-panels';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard/profile');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Your profile"
        description="Details come from the HR directory. Password changes still go through the legacy account service and end your session."
      />

      <ProfilePanels
        name={session.name}
        email={session.email}
        role={session.role ?? null}
        provider={session.provider}
        canChangePassword={Boolean(session.apiToken && session.userId)}
      />
    </div>
  );
}
