import { NextResponse } from 'next/server';

import { registerLogin } from '@/lib/access';
import { passwordGrant, getCurrentUser } from '@/lib/api';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { clientAddress, rateLimit } from '@/lib/rate-limit';
import { startSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const body = await readJsonBody(request);
  const email = String(body.email ?? '').trim();
  const password = String(body.password ?? '');

  if (!email || !password) {
    return NextResponse.json({ error: 'Enter your email and password.' }, { status: 400 });
  }

  const limited =
    rateLimit(request, 'auth:login-ip', 60, 300) ??
    rateLimit(request, 'auth:login', 10, 300, `${clientAddress(request)}:${email.toLowerCase()}`);
  if (limited) return limited;

  try {
    const tokens = await passwordGrant(email, password);
    const profile = await getCurrentUser(tokens.access_token);

    const sessionUser = {
      sub: String(profile.id ?? email),
      email: profile.email ?? email,
      name: profile.name ?? email,
      provider: 'password' as const,
      role: profile.access_role ?? undefined,
      userId: profile.id,
      apiToken: tokens.access_token,
    };
    await registerLogin(sessionUser);
    await startSession(sessionUser);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
