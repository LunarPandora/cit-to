import { headers } from 'next/headers';

import { API_BASE_URL, isDemoSource } from './env';
import type { HitOutcome } from './repo/types';
import { memoryRepository } from './repo/memory';

/**
 * In demo mode the Next app is its own resolver, so it records the hit. In API
 * mode the legacy API increments inside POST /redirect and this stays silent,
 * which is also why nothing is counted twice during the migration.
 */
function recorder() {
  return isDemoSource ? memoryRepository() : null;
}

function channelFrom(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const clean = (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 16);
  return clean || null;
}

async function referrerHost(): Promise<string | null> {
  try {
    const value = (await headers()).get('referer');
    if (!value) return null;
    return new URL(value).hostname.slice(0, 190) || null;
  } catch {
    return null;
  }
}

/**
 * Called before the redirect is issued, so expired and unknown links are
 * counted too — those are the numbers that make a dead-link report possible.
 */
export async function recordRedirect(
  slug: string,
  resolved: boolean,
  src?: string | string[],
  visitor?: {
    device?: string | null;
    os?: string | null;
    browser?: string | null;
    country?: string | null;
  },
): Promise<void> {
  const repository = recorder();
  if (!repository) return;

  // Unknown paths are crawler noise, not traffic for an alias: they have no row
  // to report against, and every 404 on the internet would land here.
  const existing = await repository.findAnyByAlias(slug);
  if (!existing) return;

  const outcome: HitOutcome = resolved ? 'ok' : 'expired';

  await repository.recordHit({
    alias: existing.alias,
    outcome,
    channel: channelFrom(src),
    referrer: await referrerHost(),
    device: visitor?.device ?? null,
    os: visitor?.os ?? null,
    browser: visitor?.browser ?? null,
    country: visitor?.country ?? null,
  });
}

export async function recordQrDownload(slug: string): Promise<void> {
  const repository = recorder();
  if (repository) {
    await repository.recordHit({ alias: slug, outcome: 'ok', kind: 'qr_download', channel: 'qr' });
    return;
  }

  // API mode: the API never sees our QR route, so the app reports the download.
  try {
    await fetch(`${API_BASE_URL}/hits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ alias: slug, outcome: 'ok', kind: 'qr_download', channel: 'qr' }),
      cache: 'no-store',
    });
  } catch {
    // Traffic reporting must not break the QR download.
  }
}
