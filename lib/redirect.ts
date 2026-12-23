/**
 * Public origin of the request. Next builds request.url from its own bind
 * address (e.g. http://localhost:3400), so behind a proxy we read the
 * forwarded host and proto headers instead.
 */
export function publicOrigin(headers: Headers, fallback: string): string {
  const first = (value: string | null) => value?.split(',')[0]?.trim() || '';
  const host = first(headers.get('x-forwarded-host')) || first(headers.get('host'));
  if (!host) return fallback;
  const proto = first(headers.get('x-forwarded-proto')) || 'http';
  return `${proto}://${host}`;
}

export function sanitizeNext(value: string | null | undefined): string {
  if (!value) return '';
  if (!value.startsWith('/') || value.startsWith('//')) return '';
  if (value.startsWith('/api')) return '';
  return value;
}

export function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return base64Url(buffer);
}

export async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return base64Url(new Uint8Array(digest));
}
