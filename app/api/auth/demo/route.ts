import { NextResponse } from 'next/server';

import { providerEnabled } from '@/lib/env';
import { DEMO_USER } from '@/lib/fixtures/user';
import { startSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (!providerEnabled('demo')) {
    return NextResponse.json({ error: 'Demo sign-in is disabled.' }, { status: 404 });
  }

  await startSession(DEMO_USER);
  return NextResponse.json({ ok: true });
}
