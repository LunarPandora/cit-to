import { NextResponse } from 'next/server';

import { parseAliasInput } from '@/lib/alias';
import { isSameOrigin, jsonError, noOriginResponse } from '@/lib/http';
import { getRepository } from '@/lib/repo';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  try {
    const repository = await getRepository(session);
    const aliases = await repository.list();
    return NextResponse.json({ aliases });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = parseAliasInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const repository = await getRepository(session);
    const created = await repository.create(parsed.value);
    return NextResponse.json({ ok: true, alias: created }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
