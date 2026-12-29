import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import { destinationHost, faviconUrl, type PreviewData } from './link-preview-shared';

const TIMEOUT_MS = 3500;
const MAX_BYTES = 160 * 1024;
const MAX_REDIRECTS = 3;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX = 500;

type CacheEntry = { value: PreviewData | null; at: number };

const globalCache = globalThis as unknown as { __citPreviewCache?: Map<string, CacheEntry> };

function isPrivateV4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIp(raw: string): boolean {
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith('[') && ip.endsWith(']')) ip = ip.slice(1, -1);
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
    if (isIP(ip) === 4) return isPrivateV4(ip);
  }
  const family = isIP(ip);
  if (family === 4) return isPrivateV4(ip);
  if (family === 6) {
    return (
      ip === '::' ||
      ip === '::1' ||
      ip.startsWith('fc') ||
      ip.startsWith('fd') ||
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb') ||
      ip.startsWith('ff')
    );
  }
  return true;
}

/** Blocks loopback, private networks and local host names before any fetch. */
export async function isPublicHost(hostname: string): Promise<boolean> {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (!host) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host.endsWith('.home.arpa')
  ) {
    return false;
  }
  if (isIP(host)) return !isPrivateIp(host);
  try {
    const addresses = await lookup(host, { all: true, verbatim: true });
    if (addresses.length === 0) return false;
    return addresses.every((entry) => !isPrivateIp(entry.address));
  } catch {
    return false;
  }
}

function decodeHtml(bytes: Buffer, contentType: string): string {
  let charset = /charset=([^;]+)/i.exec(contentType)?.[1]?.trim().replace(/^"|"$/g, '') ?? '';
  if (!charset) {
    const head = bytes.subarray(0, 4096).toString('latin1');
    charset = /<meta[^>]+charset=["']?\s*([a-z0-9_-]+)/i.exec(head)?.[1] ?? 'utf-8';
  }
  try {
    return new TextDecoder(charset.toLowerCase()).decode(bytes);
  } catch {
    return bytes.toString('utf8');
  }
}

async function fetchPage(start: URL, depth = 0): Promise<{ html: string } | null> {
  if (depth > MAX_REDIRECTS) return null;
  const response = await fetch(start, {
    method: 'GET',
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'User-Agent': 'cit.to-link-preview/1.0',
      Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
    },
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location');
    if (!location) return null;
    let next: URL;
    try {
      next = new URL(location, start);
    } catch {
      return null;
    }
    if (next.protocol !== 'http:' && next.protocol !== 'https:') return null;
    if (!(await isPublicHost(next.hostname))) return null;
    return fetchPage(next, depth + 1);
  }

  if (!response.ok) return null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType && !/text\/html|application\/xhtml/i.test(contentType)) return null;

  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value || value.length === 0) continue;
    chunks.push(value);
    total += value.length;
  }
  await reader.cancel().catch(() => undefined);
  const bytes = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return { html: decodeHtml(bytes, contentType) };
}

function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const hex = entity[1] === 'x' || entity[1] === 'X';
      const code = hex ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function extractTitle(html: string): string | null {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  let raw = title?.[1] ?? '';
  if (!raw.trim()) {
    const og =
      /<meta[^>]+(?:property|name)=["']og:title["'][^>]*content=["']([^"']*)["']/i.exec(html) ??
      /<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']og:title["']/i.exec(html);
    raw = og?.[1] ?? '';
  }
  const text = decodeEntities(raw).replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 140) : null;
}

/**
 * Reads a page title for a destination URL. The answer is cached in memory.
 * Returns null for invalid URLs, blocked hosts and pages that cannot be read.
 */
export async function getLinkPreview(raw: string): Promise<PreviewData | null> {
  const host = destinationHost(raw);
  if (!host) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  const cache = (globalCache.__citPreviewCache ??= new Map());
  const key = url.toString();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;

  let value: PreviewData | null = null;
  if (await isPublicHost(url.hostname)) {
    try {
      const page = await fetchPage(url);
      if (page) {
        value = { url: key, host, title: extractTitle(page.html), icon: faviconUrl(host) };
      }
    } catch {
      value = null;
    }
  }

  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, { value, at: Date.now() });
  return value;
}

export type DestinationHealth = {
  ok: boolean;
  status: number | null;
  reason: string | null;
};

type HealthEntry = { value: DestinationHealth; at: number };
const HEALTH_TTL_MS = 30 * 60 * 1000;
const HEALTH_MAX = 1000;
const HEALTH_TIMEOUT_MS = 6000;
const UNCHECKABLE_STATUSES = new Set([401, 403, 405, 406, 429]);
const globalHealth = globalThis as unknown as {
  __citDestinationHealth?: Map<string, HealthEntry>;
};

/** Private or local host names cannot be checked from here; never call them broken. */
function isPrivateName(hostname: string): boolean {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host.endsWith('.home.arpa')
  ) {
    return true;
  }
  if (isIP(host)) return isPrivateIp(host);
  return false;
}

/**
 * Checks whether a destination still answers. Results are cached in memory so
 * the notifications feed does not probe every link on every poll. Local and
 * private hosts are skipped, and an uncheckable link is never reported broken.
 */
export async function checkDestination(raw: string): Promise<DestinationHealth> {
  const ok: DestinationHealth = { ok: true, status: null, reason: null };
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return ok;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return ok;

  const cache = (globalHealth.__citDestinationHealth ??= new Map());
  const key = url.toString();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < HEALTH_TTL_MS) return cached.value;

  let result: DestinationHealth = ok;
  if (!isPrivateName(url.hostname)) {
    let addressOk = true;
    if (!isIP(url.hostname)) {
      try {
        const addresses = await lookup(url.hostname, { all: true, verbatim: true });
        addressOk = addresses.length > 0 && addresses.every((entry) => !isPrivateIp(entry.address));
        if (addresses.length === 0) {
          result = { ok: false, status: null, reason: 'Domain not found' };
        }
      } catch {
        addressOk = false;
        result = { ok: false, status: null, reason: 'Domain not found' };
      }
    }

    if (addressOk) {
      try {
        const response = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          cache: 'no-store',
          signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
          headers: { 'User-Agent': 'cit.to-link-check/1.0', Accept: '*/*' },
        });
        void response.body?.cancel().catch(() => undefined);
        // Bot walls and login pages answer 401/403/405/406/429 to this check
        // while the link still opens in a browser. Treat them as reachable.
        result = UNCHECKABLE_STATUSES.has(response.status)
          ? { ok: true, status: response.status, reason: null }
          : response.status >= 400
            ? { ok: false, status: response.status, reason: `Server returned HTTP ${response.status}` }
            : { ok: true, status: response.status, reason: null };
      } catch (error) {
        const name = (error as Error).name;
        result = {
          ok: false,
          status: null,
          reason: name === 'TimeoutError' ? 'Did not respond in time' : 'Could not connect',
        };
      }
    }
  }

  if (cache.size >= HEALTH_MAX) cache.clear();
  cache.set(key, { value: result, at: Date.now() });
  return result;
}

/** Last cached health answer for a destination, if any. */
export function cachedDestinationHealth(raw: string): DestinationHealth | null {
  const cache = globalHealth.__citDestinationHealth;
  if (!cache) return null;
  let key: string;
  try {
    key = new URL(raw.trim()).toString();
  } catch {
    return null;
  }
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.at >= HEALTH_TTL_MS) return null;
  return entry.value;
}
