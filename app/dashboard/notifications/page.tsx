import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PageHeader } from '@/components/dashboard/page-header';
import { NotificationsSection } from '@/components/dashboard/notifications-section';
import { getSessionAccess } from '@/lib/access';
import { buildNotificationFeed } from '@/lib/notifications';
import {
  NOTIFICATION_PAGE_LIMIT,
  applyNotificationsQuery,
  parseNotificationsQuery,
} from '@/lib/notifications-view';
import { UnauthorizedError } from '@/lib/repo/types';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard/notifications');

  const access = await getSessionAccess(session);
  const params = await searchParams;
  const query = parseNotificationsQuery(params);

  let items = null as Awaited<ReturnType<typeof buildNotificationFeed>>['items'] | null;
  let loadError: string | null = null;
  let unauthorized = false;

  try {
    const feed = await buildNotificationFeed(session, access, {
      maxItems: NOTIFICATION_PAGE_LIMIT,
    });
    items = feed.items;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      unauthorized = true;
    } else {
      loadError = error instanceof Error ? error.message : 'Could not load notifications.';
    }
  }

  if (unauthorized) redirect('/api/auth/session-expired');

  const all = items ?? [];
  const view = applyNotificationsQuery(all, query);
  const unreadIds = view.unreadIds;
  const autoUnreadIds = all.filter((item) => item.unread).map((item) => item.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Notifications"
        description="Every alert about pending approvals, links that expire soon and broken destinations. Search, filter, and mark items as read."
      />

      {loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <h2 className="font-display text-[15px] font-bold text-rose-900">
            Could not load notifications
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-rose-800">{loadError}</p>
        </div>
      ) : (
        <NotificationsSection
          rows={view.rows}
          total={view.total}
          query={{ ...query, page: view.page }}
          unreadIds={unreadIds.slice(0, NOTIFICATION_PAGE_LIMIT)}
          autoUnreadIds={autoUnreadIds}
          capped={all.length >= NOTIFICATION_PAGE_LIMIT}
        />
      )}
    </div>
  );
}
