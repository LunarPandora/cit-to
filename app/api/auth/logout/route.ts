import { NextResponse } from 'next/server';

import { logoutApi } from '@/lib/api';
import { getSession, endSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST() {
  const session = await getSession();
  if (session?.apiToken) {
    await logoutApi(session.apiToken);
  }
  await endSession();
  return NextResponse.json({ ok: true });
}
