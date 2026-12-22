export const RESERVED_SLUGS = new Set([
  'home',
  'login',
  'profile',
  'dashboard',
  'api',
  'assets',
  'fonts',
  'images',
  '_next',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'icon.png',
  'not-found',
]);

export function isReservedSlug(slug: string): boolean {
  const value = slug.trim().toLowerCase();
  if (!value) return false;
  if (RESERVED_SLUGS.has(value)) return true;
  if (value.startsWith('_')) return true;
  return value.split('/').some((segment) => RESERVED_SLUGS.has(segment));
}
