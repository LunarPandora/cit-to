import type { Alias } from './repo/types';

type CachedAlias = { alias: Alias; fetchedAt: number };

const globalState = globalThis as unknown as { __citAliasCache?: Map<string, CachedAlias> };

/** Fresh window: the public redirect uses the API again after this. */
export const ALIAS_CACHE_TTL_MS = 5 * 60 * 1000;
/** Stale window: last known aliases still resolve while the API is down. */
export const ALIAS_CACHE_STALE_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 2000;

function cache(): Map<string, CachedAlias> {
  return (globalState.__citAliasCache ??= new Map());
}

function keyFor(slug: string): string {
  return slug.trim().toLowerCase();
}

export function cacheAlias(alias: Alias): void {
  const store = cache();
  const key = keyFor(alias.alias);
  if (!store.has(key) && store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { alias: { ...alias }, fetchedAt: Date.now() });
}

export function cacheAliases(rows: Alias[]): void {
  for (const row of rows) {
    if (row.alias) cacheAlias(row);
  }
}

export function cachedAlias(slug: string, options: { allowStale?: boolean } = {}): Alias | null {
  const entry = cache().get(keyFor(slug));
  if (!entry) return null;
  const limit = options.allowStale ? ALIAS_CACHE_STALE_MS : ALIAS_CACHE_TTL_MS;
  if (Date.now() - entry.fetchedAt > limit) return null;
  return { ...entry.alias };
}

export function forgetCachedAlias(slug: string): void {
  cache().delete(keyFor(slug));
}
