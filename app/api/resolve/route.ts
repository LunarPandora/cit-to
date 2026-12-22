import { NextResponse } from 'next/server';

import { normalizeSlug, resolveAlias } from '@/lib/alias';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = normalizeSlug(url.searchParams.get('slug') ?? '');

  if (!slug) {
    return NextResponse.json({ error: 'A slug is required.' }, { status: 400 });
  }

  const alias = await resolveAlias(slug);
  if (!alias) {
    return NextResponse.json({ found: false }, { status: 404 });
  }

  return NextResponse.json({ found: true, alias: alias.alias, target: alias.value });
}
