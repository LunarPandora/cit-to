import { NextResponse } from 'next/server';

import { getSessionAccess } from '@/lib/access';
import { destinationHost } from '@/lib/link-preview-shared';
import { getLinkPreview } from '@/lib/link-preview';
import { rateLimit } from '@/lib/rate-limit';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const access = await getSessionAccess(session);
  if (!access.approved) {
    return NextResponse.json(
      { error: 'Preview is not available while your account waits for approval.' },
      { status: 403 },
    );
  }

  const limited = rateLimit(request, 'preview', 60, 60, session.email);
  if (limited) return limited;

  const url = new URL(request.url);
  const target = (url.searchParams.get('url') ?? '').trim();
  if (!target || target.length > 2048 || !destinationHost(target)) {
    return NextResponse.json({ error: 'Enter a valid http:// or https:// destination.' }, { status: 400 });
  }

  const preview = await getLinkPreview(target);
  return NextResponse.json({ preview }, { headers: { 'Cache-Control': 'no-store' } });
}
