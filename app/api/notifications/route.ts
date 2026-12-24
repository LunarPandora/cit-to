import { NextResponse } from 'next/server';

import { getSessionAccess } from '@/lib/access';
import { jsonError } from '@/lib/http';
import { buildNotificationFeed } from '@/lib/notifications';
import { rateLimit } from '@/lib/rate-limit';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const limited = rateLimit(request, 'notifications', 120, 60, session.email);
  if (limited) return limited;

  try {
    const access = await getSessionAccess(session);
    const feed = await buildNotificationFeed(session, access);
    return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return jsonError(error);
  }
}
