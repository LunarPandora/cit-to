/** Small helpers shared by the preview route (server) and the preview UI (client). */

export type PreviewData = {
  url: string;
  host: string;
  title: string | null;
  icon: string | null;
};

/** Host shown for a destination URL, without a leading www. Null for a non-http(s) value. */
export function destinationHost(value: string): string | null {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname) return null;
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** Small favicon image for a host. The browser loads it directly. */
export function faviconUrl(host: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
}
