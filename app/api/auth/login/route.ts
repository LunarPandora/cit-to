import { NextResponse } from 'next/server';

import { passwordGrant, getCurrentUser } from '@/lib/api';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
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

  try {
    const tokens = await passwordGrant(email, password);
    const profile = await getCurrentUser(tokens.access_token);

    await startSession({
      sub: String(profile.id ?? email),
      email: profile.email ?? email,
      name: profile.name ?? email,
      provider: 'password',
      role: profile.access_role ?? undefined,
      userId: profile.id,
      apiToken: tokens.access_token,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
