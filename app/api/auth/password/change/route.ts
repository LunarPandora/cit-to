import { NextResponse } from 'next/server';

import { changePassword } from '@/lib/api';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import { endSession, getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }
  if (session.provider !== 'password' || !session.apiToken || !session.userId) {
    return NextResponse.json(
      {
        error:
          'Password changes need a legacy API session. Sign in with your email and password to change it.',
      },
      { status: 400 },
    );
  }

  const limited = rateLimit(request, 'auth:change', 10, 900, session.email);
  if (limited) return limited;

  const body = await readJsonBody(request);
  const currentPassword = String(body.current_password ?? '');
  const newPassword = String(body.new_password ?? '');

  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: 'Fill in both password fields.' }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: 'New password must be at least 8 characters.' },
      { status: 400 },
    );
  }

  try {
    await changePassword(session.apiToken, session.userId, currentPassword, newPassword);
    await endSession();
    return NextResponse.json({ ok: true, loggedOut: true });
  } catch (error) {
    return jsonError(error);
  }
}
