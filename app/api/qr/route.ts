import { qrResponse } from '@/lib/qr';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  return qrResponse(request, url.searchParams.get('alias') ?? '');
}
