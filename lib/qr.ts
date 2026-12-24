import { NextResponse } from 'next/server';

import { normalizeSlug } from './alias';
import { APP_ORIGIN } from './env';
import { renderQrPng, renderQrSvg } from './qr-render';
import { getQrStyle } from './qr-style';
import { rateLimit } from './rate-limit';
import { DEFAULT_QR_STYLE, type QrStyle } from './qr-style-shared';
import { publicRepository } from './repo';
import { getSession } from './session';
import { recordQrDownload } from './traffic';

export function parseQrFormat(value: string | null): 'svg' | 'png' {
  return value === 'png' ? 'png' : 'svg';
}

export function parseQrSize(value: string | null, fallback = 512, max = 1024): number {
  const raw = Number(value);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(128, Math.round(raw)));
}

/** Encodes every segment separately so aliases with slashes stay valid path URLs. */
export function qrTarget(slug: string): string {
  const encoded = slug
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${APP_ORIGIN.replace(/\/$/, '')}/${encoded}?src=qr`;
}

export function qrFilename(slug: string, format: 'svg' | 'png'): string {
  const safe = slug.replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '') || 'qr';
  return `cit-to-${safe}.${format}`;
}

export async function currentQrStyle(): Promise<QrStyle> {
  try {
    const session = await getSession();
    if (session) return await getQrStyle(session.email);
  } catch {
    // Public QR requests without a session use the default style.
  }
  return { ...DEFAULT_QR_STYLE };
}

export async function qrResponse(request: Request, rawAlias: string): Promise<Response> {
  const limited = rateLimit(request, 'qr-public', 120, 60);
  if (limited) return limited;

  const url = new URL(request.url);
  const slug = normalizeSlug(rawAlias);

  if (!slug) {
    return NextResponse.json({ error: 'Unknown short link.' }, { status: 404 });
  }

  const repository = publicRepository();
  if (repository && !(await repository.findAnyByAlias(slug))) {
    return NextResponse.json({ error: 'Unknown short link.' }, { status: 404 });
  }

  const format = parseQrFormat(url.searchParams.get('format'));
  const size = parseQrSize(url.searchParams.get('size'));
  const style = await currentQrStyle();
  const target = qrTarget(slug);

  if (url.searchParams.get('count') !== '0') {
    await recordQrDownload(slug);
  }

  const headers = {
    'Content-Disposition': `attachment; filename="${qrFilename(slug, format)}"`,
    'Cache-Control': 'no-store',
  };

  if (format === 'png') {
    const png = await renderQrPng(target, style, size);
    return new Response(new Uint8Array(png), {
      headers: { ...headers, 'Content-Type': 'image/png' },
    });
  }

  const svg = renderQrSvg(target, style, size);
  return new Response(svg, {
    headers: { ...headers, 'Content-Type': 'image/svg+xml; charset=utf-8' },
  });
}
