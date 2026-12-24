import { NextResponse } from 'next/server';

import { getSessionAccess, logActivity } from '@/lib/access';
import { normalizeSlug } from '@/lib/alias';
import { jsonError } from '@/lib/http';
import { currentQrStyle, qrFilename, qrTarget } from '@/lib/qr';
import { renderQrPng } from '@/lib/qr-render';
import { rateLimit } from '@/lib/rate-limit';
import { getRepository } from '@/lib/repo';
import { getSession } from '@/lib/session';
import { recordQrDownload } from '@/lib/traffic';
import { createZip, type ZipEntry } from '@/lib/zip';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_ALIASES = 200;

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  try {
    const access = await getSessionAccess(session);
    if (!access.approved) {
      return NextResponse.json(
        { error: 'Your account is waiting for admin approval. QR downloads are not available yet.' },
        { status: 403 },
      );
    }

    const limited = rateLimit(request, 'export-qr', 10, 60, session.email);
    if (limited) return limited;

    const url = new URL(request.url);
    const requested = (url.searchParams.get('aliases') ?? '')
      .split(',')
      .map((part) => normalizeSlug(part))
      .filter(Boolean);
    const unique = [...new Set(requested)];

    if (unique.length === 0) {
      return NextResponse.json({ error: 'Choose at least one short link.' }, { status: 400 });
    }
    if (unique.length > MAX_ALIASES) {
      return NextResponse.json(
        { error: `Choose up to ${MAX_ALIASES} short links at a time.` },
        { status: 400 },
      );
    }

    const sizeParam = Number(url.searchParams.get('size') ?? 512);
    const size = Number.isFinite(sizeParam)
      ? Math.min(1024, Math.max(256, Math.round(sizeParam)))
      : 512;

    const repository = await getRepository(session);
    const rows = await repository.list();
    const known = new Map(rows.map((row) => [row.alias.toLowerCase(), row.alias]));
    const aliases = unique
      .map((slug) => known.get(slug))
      .filter((value): value is string => Boolean(value));

    if (aliases.length === 0) {
      return NextResponse.json({ error: 'None of the chosen short links exist.' }, { status: 404 });
    }

    const style = await currentQrStyle();
    const usedNames = new Set<string>();
    const entries: ZipEntry[] = [];

    for (const alias of aliases) {
      const png = await renderQrPng(qrTarget(alias), style, size);
      const base = qrFilename(alias, 'png');
      let name = base;
      let counter = 2;
      while (usedNames.has(name.toLowerCase())) {
        name = base.replace(/\.png$/, `-${counter}.png`);
        counter += 1;
      }
      usedNames.add(name.toLowerCase());
      entries.push({ name, data: png });
    }

    // Each file in the ZIP counts as one QR download.
    await Promise.allSettled(aliases.map((alias) => recordQrDownload(alias)));
    await logActivity(session, 'qr.zip', `${aliases.length} links`, aliases.slice(0, 5).join(', '));

    const zip = createZip(entries);
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(new Uint8Array(zip), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="cit-to-qr-${stamp}.zip"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
