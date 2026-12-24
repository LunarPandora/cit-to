import { API_BASE_URL } from './env';
import type { HitInput } from './repo/types';

type QueuedHit = { hit: HitInput; queuedAt: number };

const globalState = globalThis as unknown as {
  __citHitQueue?: QueuedHit[];
  __citHitFlushAt?: number;
};

const MAX_QUEUE = 500;
const BATCH_SIZE = 25;
const FLUSH_GAP_MS = 15_000;
const REQUEST_TIMEOUT_MS = 3000;

/**
 * Queues a redirect hit that the API did not receive (for example because the
 * request timed out and the app served a cached alias). Hits are replayed in
 * the background with POST /hits once the API answers again.
 */
export function queueHit(hit: HitInput): void {
  const queue = (globalState.__citHitQueue ??= []);
  queue.push({ hit, queuedAt: Date.now() });
  if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
}

/** Best effort: 404 means the alias is gone, so that hit is dropped. */
export async function flushQueuedHits(): Promise<void> {
  const queue = globalState.__citHitQueue;
  if (!queue || queue.length === 0) return;

  const now = Date.now();
  if (globalState.__citHitFlushAt && now - globalState.__citHitFlushAt < FLUSH_GAP_MS) return;
  globalState.__citHitFlushAt = now;

  const batch = queue.splice(0, BATCH_SIZE);
  for (const entry of batch) {
    // Very old hits are not useful for daily rollups any more.
    if (now - entry.queuedAt > 24 * 60 * 60 * 1000) continue;
    try {
      const response = await fetch(`${API_BASE_URL}/hits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          alias: entry.hit.alias,
          outcome: entry.hit.outcome,
          kind: entry.hit.kind ?? 'redirect',
          channel: entry.hit.channel ?? null,
          referrer: entry.hit.referrer ?? null,
          device: entry.hit.device ?? null,
          os: entry.hit.os ?? null,
          browser: entry.hit.browser ?? null,
          country: entry.hit.country ?? null,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok && response.status !== 404) queue.push(entry);
    } catch {
      queue.push(entry);
    }
  }

  if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
}
