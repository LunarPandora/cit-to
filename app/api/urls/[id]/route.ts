import { NextResponse } from 'next/server';

import { parseAliasInput } from '@/lib/alias';
import { isSameOrigin, jsonError, noOriginResponse } from '@/lib/http';
import { getRepository } from '@/lib/repo';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

async function resolveId(context: Context): Promise<number | null> {
  const { id } = await context.params;
  const parsed = Number(id);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function PATCH(request: Request, context: Context) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const id = await resolveId(context);
  if (!id) return NextResponse.json({ error: 'Unknown short link.' }, { status: 400 });

  const body = await request.json().catch(() => null);
  const parsed = parseAliasInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const repository = await getRepository(session);
    const updated = await repository.update(id, parsed.value);
    return NextResponse.json({ ok: true, alias: updated });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const id = await resolveId(context);
  if (!id) return NextResponse.json({ error: 'Unknown short link.' }, { status: 400 });

  try {
    const repository = await getRepository(session);
    await repository.remove(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
