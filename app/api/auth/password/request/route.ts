import { NextResponse } from 'next/server';

import { requestPasswordReset } from '@/lib/api';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { clientAddress, rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const body = await readJsonBody(request);
  const email = String(body.email ?? '').trim();
  if (!email) {
    return NextResponse.json({ error: 'Enter the email on your account.' }, { status: 400 });
  }

  const limited =
    rateLimit(request, 'auth:reset-ip', 20, 900) ??
    rateLimit(request, 'auth:reset', 5, 900, `${clientAddress(request)}:${email.toLowerCase()}`);
  if (limited) return limited;

  try {
    const message = await requestPasswordReset(email);
    return NextResponse.json({ ok: true, message });
  } catch (error) {
    return jsonError(error);
  }
}
