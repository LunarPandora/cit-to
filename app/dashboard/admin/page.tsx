import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ActivityLog } from '@/components/admin/activity-log';
import { AdminUsersPanel } from '@/components/admin/admin-users-panel';
import { PageHeader } from '@/components/dashboard/page-header';
import { getSessionAccess, listActivity, listUsers } from '@/lib/access';
import { getSession } from '@/lib/session';
import { metaLabelClass } from '@/lib/styles';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Admin' };

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard/admin');

  const access = await getSessionAccess(session);
  if (!access.admin) redirect('/dashboard');

  const [users, activity] = await Promise.all([listUsers(), listActivity(200)]);
  const admins = users.filter((user) => user.role === 'admin').length;
  const standard = users.filter((user) => user.role === 'standard').length;
  const pending = users.filter((user) => user.role === 'pending').length;
  const denied = users.filter((user) => user.role === 'denied').length;

  const stats = [
    { label: 'Users', value: users.length },
    { label: 'Admin', value: admins },
    { label: 'Standard', value: standard },
    { label: 'Pending', value: pending },
    { label: 'Denied', value: denied },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Users and activity"
        description="Approve Calvin accounts, add users before their first sign-in, and review what happened on cit.to. Only admin accounts can open this page."
      />

      <section
        aria-label="Access summary"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-5"
      >
        {stats.map((stat) => (
          <div key={stat.label} className="bg-surface px-4 py-3.5">
            <p className={metaLabelClass}>{stat.label}</p>
            <p className="mt-1.5 font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-ink">
              {stat.value.toLocaleString('en-GB')}
            </p>
          </div>
        ))}
      </section>

      <AdminUsersPanel users={users} currentEmail={access.user.email} />

      <ActivityLog entries={activity} />
    </div>
  );
}
