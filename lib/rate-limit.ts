import { NextResponse } from 'next/server';

type Bucket = { count: number; resetAt: number };

const globalState = globalThis as unknown as { __citRateBuckets?: Map<string, Bucket> };
const MAX_BUCKETS = 5000;

function buckets(): Map<string, Bucket> {
  const store = (globalState.__citRateBuckets ??= new Map());
  if (store.size > MAX_BUCKETS) {
    const now = Date.now();
    for (const [key, bucket] of store) {
      if (bucket.resetAt <= now) store.delete(key);
    }
    if (store.size > MAX_BUCKETS) store.clear();
  }
  return store;
}

/** Best-effort client address, using the proxy headers set by nginx. */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') ?? '';
  const first = forwarded.split(',')[0]?.trim();
  return first || request.headers.get('x-real-ip')?.trim() || 'local';
}

/**
 * Fixed-window limiter per scope and key. Returns a 429 response when the
 * caller is over the limit, or null when the request may continue.
 */
export function rateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
  keySuffix?: string,
): NextResponse | null {
  const now = Date.now();
  const key = `${scope}:${keySuffix ?? clientAddress(request)}`;
  const store = buckets();
  const current = store.get(key);

  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return null;
  }

  current.count += 1;
  if (current.count <= limit) return null;

  const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
  return NextResponse.json(
    {
      error: `Too many requests. Try again in ${retryAfter} ${retryAfter === 1 ? 'second' : 'seconds'}.`,
    },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' },
    },
  );
}
