import { cacheAlias, cachedAlias, forgetCachedAlias } from './alias-cache';
import { isDemoSource } from './env';
import { normalizeDate, validity } from './date';
import { flushQueuedHits, queueHit } from './hit-queue';
import { isReservedSlug } from './reserved';
import { memoryRepository } from './repo/memory';
import type { Alias, AliasInput } from './repo/types';

const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]*$/i;
const REDIRECT_TIMEOUT_MS = 3500;

function hitChannel(src: string | undefined): string | null {
  const clean = (src ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 16);
  return clean || null;
}

export function normalizeSlug(raw: string): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Malformed percent sequences stay as-is.
  }
  return decoded.replace(/^\/+|\/+$/g, '').toLowerCase();
}

export function safeTarget(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

type ParseResult = { ok: true; value: AliasInput } | { ok: false; error: string };

export function parseAliasInput(body: unknown): ParseResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }

  const input = body as Record<string, unknown>;
  const alias = normalizeSlug(String(input.alias ?? ''));

  if (!alias) return { ok: false, error: 'Short URL is required.' };
  if (alias.length > 80) return { ok: false, error: 'Short URL must be 80 characters or fewer.' };
  if (!SLUG_PATTERN.test(alias)) {
    return {
      ok: false,
      error: 'Short URL may only contain letters, numbers, dots, hyphens and underscores.',
    };
  }
  if (isReservedSlug(alias)) {
    return { ok: false, error: `"${alias}" is reserved by the app and cannot be used.` };
  }

  const value = String(input.value ?? '').trim();
  if (!safeTarget(value)) {
    return { ok: false, error: 'Destination must be a valid http:// or https:// URL.' };
  }

  const rawStart = typeof input.start_date === 'string' ? input.start_date.trim() : '';
  const rawEnd = typeof input.end_date === 'string' ? input.end_date.trim() : '';
  const start = normalizeDate(rawStart);
  const end = normalizeDate(rawEnd);

  if (rawStart && !start && rawStart !== '0000-00-00') {
    return { ok: false, error: 'Start date must use the YYYY-MM-DD format.' };
  }
  if (rawEnd && !end && rawEnd !== '0000-00-00') {
    return { ok: false, error: 'End date must use the YYYY-MM-DD format.' };
  }
  if (start && end && end < start) {
    return { ok: false, error: 'The end date must be on or after the start date.' };
  }

  return { ok: true, value: { alias, value, start_date: start, end_date: end } };
}

/** Resolves a slug to a live alias, using fixtures in demo mode. */
export async function resolveAlias(
  slug: string,
  meta?: {
    src?: string;
    referrer?: string | null;
    device?: string | null;
    os?: string | null;
    browser?: string | null;
    country?: string | null;
  },
): Promise<Alias | null> {
  if (isDemoSource) {
    return memoryRepository().findByAlias(slug);
  }

  // While the API is down, serve the last known alias from memory. The hit is
  // queued and replayed with POST /hits once the API is reachable again.
  const fallback = (): Alias | null => {
    const stale = cachedAlias(slug, { allowStale: true });
    if (!stale) return null;
    const state = validity(stale);
    if (state !== 'active' && state !== 'always') return null;
    queueHit({
      alias: slug,
      outcome: 'ok',
      kind: 'redirect',
      channel: hitChannel(meta?.src),
      referrer: meta?.referrer ?? null,
      device: meta?.device ?? null,
      os: meta?.os ?? null,
      browser: meta?.browser ?? null,
      country: meta?.country ?? null,
    });
    return stale;
  };

  try {
    const response = await fetch(`${process.env.API_BASE_URL || 'https://api.calvin.ac.id'}/redirect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      // Visitor labels only describe the hit the API records; they do not change resolution.
      body: JSON.stringify({
        alias: slug,
        src: meta?.src ?? null,
        referrer: meta?.referrer ?? null,
        device: meta?.device ?? null,
        os: meta?.os ?? null,
        browser: meta?.browser ?? null,
        country: meta?.country ?? null,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(REDIRECT_TIMEOUT_MS),
    });
    if (response.status >= 500) return fallback();
    if (!response.ok) {
      // 400 = not started or expired, 404 = unknown. Forget that alias so a
      // later outage cannot bring a retired link back.
      forgetCachedAlias(slug);
      return null;
    }
    const body = (await response.json()) as Partial<Alias>;
    if (!body || !body.value) return fallback();
    const alias: Alias = {
      id: Number(body.id ?? 0),
      alias: String(body.alias ?? slug),
      value: String(body.value),
      start_date: normalizeDate(body.start_date ?? null),
      end_date: normalizeDate(body.end_date ?? null),
      description: body.description ?? null,
      created_by: body.created_by ?? null,
      created_at: String(body.created_at ?? ''),
      updated_at: String(body.updated_at ?? ''),
    };
    cacheAlias(alias);
    void flushQueuedHits().catch(() => undefined);
    return alias;
  } catch {
    return fallback();
  }
}
