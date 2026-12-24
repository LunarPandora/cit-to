import { NextResponse } from 'next/server';

import { registerLogin } from '@/lib/access';
import { providerEnabled } from '@/lib/env';
import { DEMO_USER } from '@/lib/fixtures/user';
import { rateLimit } from '@/lib/rate-limit';
import { startSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const limited = rateLimit(request, 'auth:demo', 30, 60);
  if (limited) return limited;

  if (!providerEnabled('demo')) {
    return NextResponse.json({ error: 'Demo sign-in is disabled.' }, { status: 404 });
  }

  await registerLogin(DEMO_USER);
  await startSession(DEMO_USER);
  return NextResponse.json({ ok: true });
}
