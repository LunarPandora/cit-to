import { getSessionAccess, logActivity } from '@/lib/access';
import { normalizeSlug } from '@/lib/alias';
import { dayKey, resolveRange, shiftDay } from '@/lib/date';
import { rateLimit } from '@/lib/rate-limit';
import { getRepository } from '@/lib/repo';
import { AliasError, UnauthorizedError, type Breakdown, type TrafficExportRow } from '@/lib/repo/types';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function cell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function pairList(rows: Breakdown): string {
  return rows.map((row) => `${row.name}: ${row.hits}`).join(' | ');
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response('Not signed in.', {
      status: 401,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const access = await getSessionAccess(session);
  if (!access.approved) {
    return new Response('Your account is waiting for admin approval. Export is not available yet.', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const limited = rateLimit(request, 'export-hits', 20, 60, session.email);
  if (limited) return limited;

  const url = new URL(request.url);
  const only = normalizeSlug(url.searchParams.get('alias') ?? '');
  const fromRaw = url.searchParams.get('from') ?? undefined;
  const toRaw = url.searchParams.get('to') ?? undefined;

  let range: { from: string; to: string };
  if (!fromRaw && !toRaw && url.searchParams.get('days')) {
    // Older links use ?days=N; keep them working.
    const days = Math.min(365, Math.max(1, Math.floor(Number(url.searchParams.get('days')) || 30)));
    const today = dayKey();
    range = { from: shiftDay(today, -(days - 1)), to: today };
  } else {
    range = resolveRange(fromRaw, toRaw);
  }

  let rows: TrafficExportRow[];
  try {
    rows = await (await getRepository(session)).trafficExport(range);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return textResponse(error.message, 401);
    }
    if (error instanceof AliasError) {
      return textResponse(`Export failed: ${error.message}`, error.status);
    }
    console.error('[cit.to] export failed', error);
    return textResponse('Export failed: the traffic service is not available. Try again in a moment.', 502);
  }
  if (only) rows = rows.filter((row) => row.alias.toLowerCase() === only);

  await logActivity(session, 'export.csv', only || 'all links', `${range.from} → ${range.to}`);

  const header = 'alias,from,to,hits,expired,missing,qr_downloads,channels,countries';
  const body = [
    header,
    ...rows.map((row) =>
      [
        row.alias,
        range.from,
        range.to,
        row.hits,
        row.expired,
        row.missing,
        row.qr_downloads,
        pairList(row.channels),
        pairList(row.countries),
      ]
        .map(cell)
        .join(','),
    ),
  ].join('\n');

  const safeOnly = only.replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '');
  const filename = `${safeOnly ? `cit-to-${safeOnly}` : 'cit-to'}-hits-${range.from}-to-${range.to}.csv`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
