import { normalizeSlug } from '@/lib/alias';
import { getRepository } from '@/lib/repo';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

function cell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response('Not signed in.', {
      status: 401,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const url = new URL(request.url);
  const days = Math.min(365, Math.max(1, Math.floor(Number(url.searchParams.get('days')) || 30)));
  const only = normalizeSlug(url.searchParams.get('alias') ?? '');

  let rows = await (await getRepository(session)).trafficDays(days).catch(() => []);
  if (only) rows = rows.filter((row) => row.alias.toLowerCase() === only);

  const header = 'alias,day,hits,expired,missing,qr_downloads';
  const body = [
    header,
    ...rows.map((row) =>
      [row.alias, row.day, row.hits, row.expired, row.missing, row.qr_downloads].map(cell).join(','),
    ),
  ].join('\n');

  const filename = only ? `cit-to-${only}-hits-${days}d.csv` : `cit-to-hits-${days}d.csv`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
