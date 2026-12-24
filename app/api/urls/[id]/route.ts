import { NextResponse } from 'next/server';

import { getSessionAccess, logActivity, ownsAlias } from '@/lib/access';
import { parseAliasInput } from '@/lib/alias';
import { isSameOrigin, jsonError, noOriginResponse } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import { getRepository } from '@/lib/repo';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

async function resolveId(context: Context): Promise<number | null> {
  const { id } = await context.params;
  const parsed = Number(id);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function pendingResponse() {
  return NextResponse.json(
    { error: 'Your account is waiting for admin approval. You can only view the link list.' },
    { status: 403 },
  );
}

export async function PATCH(request: Request, context: Context) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const limited = rateLimit(request, 'urls-write', 60, 60, session.email);
  if (limited) return limited;

  const id = await resolveId(context);
  if (!id) return NextResponse.json({ error: 'Unknown short link.' }, { status: 400 });

  const body = await request.json().catch(() => null);
  const parsed = parseAliasInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const access = await getSessionAccess(session);
    if (!access.approved) return pendingResponse();

    const repository = await getRepository(session);
    const existing = (await repository.list()).find((row) => row.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'That short URL no longer exists.' }, { status: 404 });
    }

    const updated = await repository.update(id, parsed.value);
    const detail =
      existing.alias !== updated.alias
        ? `cit.to/${existing.alias} → cit.to/${updated.alias} · ${updated.value}`
        : updated.value;
    await logActivity(session, 'link.updated', updated.alias, detail);
    return NextResponse.json({ ok: true, alias: updated });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  if (!isSameOrigin(request)) return noOriginResponse();

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const limited = rateLimit(request, 'urls-write', 60, 60, session.email);
  if (limited) return limited;

  const id = await resolveId(context);
  if (!id) return NextResponse.json({ error: 'Unknown short link.' }, { status: 400 });

  try {
    const access = await getSessionAccess(session);
    if (!access.approved) return pendingResponse();

    const repository = await getRepository(session);
    const existing = (await repository.list()).find((row) => row.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'That short URL no longer exists.' }, { status: 404 });
    }

    if (!access.admin && !ownsAlias(existing, session)) {
      return NextResponse.json(
        { error: 'You can only delete links you added.' },
        { status: 403 },
      );
    }

    await repository.remove(id);
    await logActivity(session, 'link.deleted', existing.alias, existing.value);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
