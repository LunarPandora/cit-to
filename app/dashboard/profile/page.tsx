import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PageHeader } from '@/components/dashboard/page-header';
import { ProfilePanels } from '@/components/profile/profile-panels';
import { QrStylePanel } from '@/components/profile/qr-style-panel';
import { getSessionAccess, roleLabel } from '@/lib/access';
import { getQrStyle } from '@/lib/qr-style';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard/profile');
  const access = await getSessionAccess(session);
  const qrStyle = await getQrStyle(session.email);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Your profile"
        description="Details come from the HR directory. Password changes still go through the legacy account service and end your session. Choose your QR code style below."
      />

      <ProfilePanels
        name={session.name}
        email={session.email}
        picture={access.user.picture ?? session.picture ?? null}
        role={session.role ?? null}
        accessLabel={roleLabel(access.role)}
        provider={session.provider}
        canChangePassword={session.provider === 'password' && Boolean(session.apiToken && session.userId)}
      />

      <QrStylePanel initialStyle={qrStyle} canEdit={access.approved} />
    </div>
  );
}
