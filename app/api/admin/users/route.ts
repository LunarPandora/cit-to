import { NextResponse } from 'next/server';

import { addUser, getSessionAccess, listUsers } from '@/lib/access';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  try {
    const access = await getSessionAccess(session);
    if (!access.admin) return NextResponse.json({ error: 'Admin access is required.' }, { status: 403 });
    return NextResponse.json({ users: await listUsers() });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await readJsonBody(request);

  try {
    const access = await getSessionAccess(session);
    if (!access.admin) return NextResponse.json({ error: 'Admin access is required.' }, { status: 403 });

    const limited = rateLimit(request, 'admin-write', 30, 60, session.email);
    if (limited) return limited;

    const user = await addUser(session, {
      email: String(body.email ?? ''),
      name: String(body.name ?? ''),
      role: String(body.role ?? 'standard'),
    });
    return NextResponse.json({ ok: true, user }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
