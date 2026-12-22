import { NextResponse } from 'next/server';
import QRCode from 'qrcode';

import { normalizeSlug } from '@/lib/alias';
import { APP_ORIGIN } from '@/lib/env';
import { publicRepository } from '@/lib/repo';
import { recordQrDownload } from '@/lib/traffic';

export const dynamic = 'force-dynamic';

const BRAND = '#800507';

export async function GET(
  request: Request,
  context: { params: Promise<{ alias: string }> },
) {
  const url = new URL(request.url);
  const slug = normalizeSlug((await context.params).alias);

  if (!slug) {
    return NextResponse.json({ error: 'Unknown short link.' }, { status: 404 });
  }

  const repository = publicRepository();
  if (repository && !(await repository.findAnyByAlias(slug))) {
    return NextResponse.json({ error: 'Unknown short link.' }, { status: 404 });
  }

  const format = url.searchParams.get('format') === 'png' ? 'png' : 'svg';
  const rawSize = Number(url.searchParams.get('size'));
  const size = Number.isFinite(rawSize) ? Math.min(1024, Math.max(128, rawSize)) : 512;

  // Tag the code so scans can be told apart from plain link clicks; the alias
  // still redirects to the stored destination, the parameter only labels traffic.
  const target = `${APP_ORIGIN.replace(/\/$/, '')}/${encodeURIComponent(slug)}?src=qr`;
  const options = {
    margin: 1,
    width: size,
    errorCorrectionLevel: 'M' as const,
    color: { dark: BRAND, light: '#ffffff' },
  };

  if (url.searchParams.get('count') !== '0') {
    await recordQrDownload(slug);
  }

  const filename = `cit-to-${slug}.${format}`;
  const headers = {
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
  };

  if (format === 'png') {
    const buffer = await QRCode.toBuffer(target, { ...options, type: 'png' });
    return new Response(new Uint8Array(buffer), {
      headers: { ...headers, 'Content-Type': 'image/png' },
    });
  }

  const svg = await QRCode.toString(target, { ...options, type: 'svg' });
  return new Response(svg, {
    headers: { ...headers, 'Content-Type': 'image/svg+xml; charset=utf-8' },
  });
}
