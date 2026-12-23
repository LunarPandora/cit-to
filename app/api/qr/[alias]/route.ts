import { qrResponse } from '@/lib/qr';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ alias: string }> },
) {
  return qrResponse(request, (await context.params).alias);
}
