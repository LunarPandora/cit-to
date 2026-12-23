export type DeviceKind = 'mobile' | 'tablet' | 'desktop' | 'bot';

export type ClientInfo = {
  device: DeviceKind | null;
  os: string | null;
  browser: string | null;
};

const BOT_PATTERN =
  /googlebot|bingbot|yandexbot|duckduckbot|baiduspider|slurp|sogou|exabot|facebot|facebookexternalhit|ia_archiver|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|applebot|twitterbot|linkedinbot|telegrambot|discordbot|slackbot|skypeuripreview|embedly|quora link preview|pinterestbot|curl\/|wget\/|python-requests|go-http-client|libwww-perl|okhttp\//i;

const TABLET_PATTERN = /ipad|tablet|playbook|silk|kindle|android(?!.*mobile)/i;
const MOBILE_PATTERN =
  /mobi|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i;

const COUNTRY_PATTERN = /^[A-Za-z]{2}$/;

/** Lower-case slug used for the visitor's country (ISO 3166-1 alpha-2), or null. */
export function normalizeCountry(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return COUNTRY_PATTERN.test(code) ? code : null;
}

/**
 * Turns a User-Agent header into small, fixed labels. Only these labels are
 * stored; the raw User-Agent and the IP address are never saved.
 */
export function parseClient(userAgent: string | null | undefined): ClientInfo {
  const text = (userAgent ?? '').trim();
  if (!text) return { device: null, os: null, browser: null };

  if (BOT_PATTERN.test(text)) {
    return { device: 'bot', os: null, browser: 'other' };
  }

  let device: DeviceKind = 'desktop';
  if (TABLET_PATTERN.test(text)) device = 'tablet';
  else if (MOBILE_PATTERN.test(text)) device = 'mobile';

  let os: string | null = 'other';
  if (/windows phone|windows nt|win64|wow64/i.test(text)) os = 'windows';
  else if (/iphone|ipad|ipod/i.test(text)) os = 'ios';
  else if (/android/i.test(text)) os = 'android';
  else if (/cros/i.test(text)) os = 'chromeos';
  else if (/mac os x|macintosh/i.test(text)) os = 'macos';
  else if (/linux|x11/i.test(text)) os = 'linux';

  let browser: string | null = 'other';
  if (/edg(e|a|ios)?\//i.test(text)) browser = 'edge';
  else if (/opr\/|opera|opios/i.test(text)) browser = 'opera';
  else if (/samsungbrowser/i.test(text)) browser = 'samsung';
  else if (/instagram/i.test(text)) browser = 'instagram';
  else if (/fbav|fban|fb_iab/i.test(text)) browser = 'facebook';
  else if (/whatsapp/i.test(text)) browser = 'whatsapp';
  else if (/firefox\/|fxios/i.test(text)) browser = 'firefox';
  else if (/chrome\/|crios|chromium/i.test(text)) browser = 'chrome';
  else if (/safari\//i.test(text)) browser = 'safari';

  return { device, os, browser };
}

function isPrivateAddress(raw: string): boolean {
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (!ip) return true;
  if (ip === '::1' || ip === '::' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80')) {
    return true;
  }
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
    a >= 224
  );
}

type CountryCache = Map<string, { code: string | null; at: number }>;

const globalGeo = globalThis as unknown as { __citCountryCache?: CountryCache };

const COUNTRY_TTL_OK = 24 * 60 * 60 * 1000;
const COUNTRY_TTL_MISS = 60 * 60 * 1000;

/**
 * Country comes from the nginx GeoIP header when present (IPv4). When it is
 * missing (IPv6, or local requests), ask country.is once per IP and cache the
 * answer in memory. A failed lookup becomes null and never blocks the redirect.
 */
export async function resolveCountry(
  headerCountry: string | null | undefined,
  ip: string | null | undefined,
): Promise<string | null> {
  const fromHeader = normalizeCountry(headerCountry);
  if (fromHeader) return fromHeader;

  const address = (ip ?? '').trim();
  if (!address || isPrivateAddress(address)) return null;

  const cache = (globalGeo.__citCountryCache ??= new Map());
  const cached = cache.get(address);
  if (cached && Date.now() - cached.at < (cached.code ? COUNTRY_TTL_OK : COUNTRY_TTL_MISS)) {
    return cached.code;
  }

  let code: string | null = null;
  try {
    const response = await fetch(`https://api.country.is/${encodeURIComponent(address)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(700),
    });
    if (response.ok) {
      const body = (await response.json().catch(() => null)) as { country?: unknown } | null;
      code = normalizeCountry(typeof body?.country === 'string' ? body.country : null);
    }
  } catch {
    code = null;
  }

  if (cache.size > 2000) cache.clear();
  cache.set(address, { code, at: Date.now() });
  return code;
}
