import { NextResponse } from 'next/server';

import { getSessionAccess, setUserRole } from '@/lib/access';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ email: string }> };

export async function PATCH(request: Request, context: Context) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { email } = await context.params;
  const body = await readJsonBody(request);

  try {
    const access = await getSessionAccess(session);
    if (!access.admin) return NextResponse.json({ error: 'Admin access is required.' }, { status: 403 });

    const limited = rateLimit(request, 'admin-write', 30, 60, session.email);
    if (limited) return limited;

    const user = await setUserRole(session, decodeURIComponent(email), String(body.role ?? ''));
    return NextResponse.json({ ok: true, user });
  } catch (error) {
    return jsonError(error);
  }
}
