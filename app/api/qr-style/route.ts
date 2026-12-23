import { NextResponse } from 'next/server';

import { getSessionAccess, logActivity } from '@/lib/access';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { getQrStyle, saveQrStyle } from '@/lib/qr-style';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  try {
    const style = await getQrStyle(session.email);
    return NextResponse.json({ style });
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
    if (!access.approved) {
      return NextResponse.json(
        { error: 'Your account is waiting for admin approval. QR style is locked.' },
        { status: 403 },
      );
    }

    const style = await saveQrStyle(session.email, body);
    await logActivity(
      session,
      'qr.style_updated',
      'QR code style',
      `${style.shape}, ${style.dark} on ${style.light}`,
    );
    return NextResponse.json({ ok: true, style });
  } catch (error) {
    return jsonError(error);
  }
}
