import { NextResponse } from 'next/server';

import { getSessionAccess, logActivity } from '@/lib/access';
import { parseAliasInput } from '@/lib/alias';
import { isSameOrigin, jsonError, noOriginResponse } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import { getRepository } from '@/lib/repo';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  try {
    const access = await getSessionAccess(session);
    const repository = await getRepository(session);
    const aliases = await repository.list();

    if (!access.approved) {
      // Pending accounts only see the alias, dates and status.
      return NextResponse.json({
        aliases: aliases.map(({ alias, start_date, end_date }) => ({
          alias,
          start_date,
          end_date,
        })),
      });
    }

    return NextResponse.json({ aliases });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const limited = rateLimit(request, 'urls-write', 60, 60, session.email);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = parseAliasInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const access = await getSessionAccess(session);
    if (!access.approved) {
      return NextResponse.json(
        { error: 'Your account is waiting for admin approval. You can only view the link list.' },
        { status: 403 },
      );
    }

    const repository = await getRepository(session);
    const created = await repository.create(parsed.value, session.email);
    await logActivity(session, 'link.created', created.alias, created.value);
    return NextResponse.json({ ok: true, alias: created }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
