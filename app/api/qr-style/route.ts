import { NextResponse } from 'next/server';
import sharp from 'sharp';

import { getSessionAccess, logActivity } from '@/lib/access';
import { isSameOrigin, jsonError, noOriginResponse, readJsonBody } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import { getQrStyle, saveQrStyle } from '@/lib/qr-style';
import { sanitizeQrStyle } from '@/lib/qr-style-shared';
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

    const limited = rateLimit(request, 'qr-style-write', 60, 60, session.email);
    if (limited) return limited;

    const candidate = sanitizeQrStyle(body);
    if (candidate.logo?.startsWith('data:image/')) {
      try {
        const bytes = Buffer.from(candidate.logo.split(',')[1] ?? '', 'base64');
        // Force a full decode so corrupt files are rejected before they are saved.
        await sharp(bytes).raw().toBuffer();
      } catch {
        return NextResponse.json(
          { error: 'That logo image could not be read. Upload a PNG, JPG or WebP image.' },
          { status: 400 },
        );
      }
    }

    const style = await saveQrStyle(session.email, candidate);
    await logActivity(
      session,
      'qr.style_updated',
      'QR code style',
      `${style.shape}, ${style.dark} on ${style.light}${style.logo ? ', with logo' : ''}`,
    );
    return NextResponse.json({ ok: true, style });
  } catch (error) {
    return jsonError(error);
  }
}
