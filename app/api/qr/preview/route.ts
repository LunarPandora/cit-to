import { APP_ORIGIN } from '@/lib/env';
import { parseQrFormat, parseQrSize } from '@/lib/qr';
import { renderQrPng, renderQrSvg } from '@/lib/qr-render';
import { rateLimit } from '@/lib/rate-limit';
import { DEFAULT_QR_STYLE, sanitizeQrStyle } from '@/lib/qr-style-shared';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const limited = rateLimit(request, 'qr-preview', 120, 60);
  if (limited) return limited;

  const url = new URL(request.url);
  const params = url.searchParams;
  const style = sanitizeQrStyle({
    dark: params.get('dark') ?? DEFAULT_QR_STYLE.dark,
    light: params.get('light') ?? DEFAULT_QR_STYLE.light,
    shape: params.get('shape') ?? DEFAULT_QR_STYLE.shape,
    margin: params.get('margin') ?? DEFAULT_QR_STYLE.margin,
    logo: params.get('logo') ?? null,
  });
  const format = parseQrFormat(params.get('format'));
  const size = parseQrSize(params.get('size'), 256, 512);
  const target = `${APP_ORIGIN.replace(/\/$/, '')}/your-link?src=qr`;
  const headers = { 'Cache-Control': 'no-store' };

  if (format === 'png') {
    const png = await renderQrPng(target, style, size);
    return new Response(new Uint8Array(png), {
      headers: { ...headers, 'Content-Type': 'image/png' },
    });
  }

  return new Response(renderQrSvg(target, style, size), {
    headers: { ...headers, 'Content-Type': 'image/svg+xml; charset=utf-8' },
  });
}
