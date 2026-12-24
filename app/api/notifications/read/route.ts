import { NextResponse } from 'next/server';

import { markNotificationsSeen } from '@/lib/access';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { MAX_NOTIFICATION_ID_LENGTH } from '@/lib/notifications-shared';
import { rateLimit } from '@/lib/rate-limit';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const limited = rateLimit(request, 'notifications-read', 60, 60, session.email);
  if (limited) return limited;

  const body = await readJsonBody(request);
  const raw = Array.isArray(body.ids) ? body.ids : [];
  const ids = raw
    .filter(
      (id): id is string =>
        typeof id === 'string' && id.length > 0 && id.length <= MAX_NOTIFICATION_ID_LENGTH,
    )
    .slice(0, 100);
  if (ids.length === 0) {
    return NextResponse.json({ error: 'Choose at least one notification.' }, { status: 400 });
  }

  try {
    await markNotificationsSeen(session.email, ids);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
