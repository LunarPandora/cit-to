'use client';

import { Globe } from 'lucide-react';
import { useEffect, useState } from 'react';

import { cn } from '@/lib/cn';
import { destinationHost, faviconUrl, type PreviewData } from '@/lib/link-preview-shared';

type PreviewState = { status: 'idle' | 'loading' | 'ready'; preview: PreviewData | null };

// One request per URL per browser session; the server also caches the answer.
const clientCache = new Map<string, PreviewData | null>();

function usePreview(url: string): PreviewState {
  const value = url.trim();
  const [state, setState] = useState<PreviewState>(() => {
    if (!value) return { status: 'idle', preview: null };
    return clientCache.has(value)
      ? { status: 'ready', preview: clientCache.get(value) ?? null }
      : { status: 'loading', preview: null };
  });

  useEffect(() => {
    if (!value) {
      setState({ status: 'idle', preview: null });
      return;
    }
    if (clientCache.has(value)) {
      setState({ status: 'ready', preview: clientCache.get(value) ?? null });
      return;
    }

    const controller = new AbortController();
    setState({ status: 'loading', preview: null });
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/preview?url=${encodeURIComponent(value)}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          setState({ status: 'ready', preview: null });
          return;
        }
        const data = (await response.json().catch(() => null)) as { preview?: PreviewData | null } | null;
        const preview = data?.preview ?? null;
        clientCache.set(value, preview);
        setState({ status: 'ready', preview });
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setState({ status: 'ready', preview: null });
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  return state;
}

function Favicon({ host, className }: { host: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [host]);

  if (!host || failed) {
    return <Globe className={cn('size-4 shrink-0 text-ink-soft/45', className)} aria-hidden />;
  }

  return (
    <img
      src={faviconUrl(host)}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('size-4 shrink-0 rounded-[4px]', className)}
    />
  );
}

/** Destination cell: favicon, URL and the page title once it is read. */
export function LinkPreview({ value }: { value: string }) {
  const host = destinationHost(value);
  const { status, preview } = usePreview(value);
  const title = preview?.title ?? null;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Favicon host={host} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] leading-tight text-ink-soft" title={value}>
          {value}
        </p>
        {title ? (
          <p
            className="mt-0.5 truncate text-[11.5px] leading-tight text-ink-soft/70"
            title={title}
          >
            {title}
          </p>
        ) : status === 'loading' && host ? (
          <span
            aria-hidden
            className="mt-1 block h-2 w-2/3 animate-pulse rounded-full bg-canvas"
          />
        ) : null}
      </div>
    </div>
  );
}

/** Preview box under the Destination field in the create/edit dialog. */
export function DestinationPreview({ value }: { value: string }) {
  const host = destinationHost(value);
  const { status, preview } = usePreview(host ? value : '');
  if (!host) return null;

  const title = preview?.title ?? null;
  const subtitle = status === 'loading' ? 'Reading page…' : title ? host : 'No page preview available';

  return (
    <div className="mt-2 flex items-center gap-2.5 rounded-[10px] border border-line bg-canvas/50 px-3 py-2">
      <Favicon host={host} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-medium text-ink" title={title ?? host}>
          {title ?? host}
        </p>
        <p className="truncate text-[11.5px] leading-snug text-ink-soft/80">{subtitle}</p>
      </div>
    </div>
  );
}
