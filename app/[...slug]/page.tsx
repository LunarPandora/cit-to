import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { RedirectView } from '@/components/public/redirect-view';
import { normalizeSlug, resolveAlias, safeTarget } from '@/lib/alias';
import { recordRedirect } from '@/lib/traffic';

export const dynamic = 'force-dynamic';

export default async function AliasRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const { src } = await searchParams;
  const joined = Array.isArray(slug) ? slug.join('/') : String(slug ?? '');
  const normalized = normalizeSlug(joined);

  // Pass the source label and referring host so the API can tag the hit.
  const refererHeader = (await headers()).get('referer');
  let referrer: string | null = null;
  if (refererHeader) {
    try {
      referrer = new URL(refererHeader).hostname.slice(0, 190) || null;
    } catch {
      referrer = null;
    }
  }
  const rawSrc = Array.isArray(src) ? src[0] : src;

  const alias = await resolveAlias(normalized, { src: rawSrc, referrer });
  const target = alias ? safeTarget(alias.value) : null;

  // Counted first: notFound() and redirect() both throw.
  await recordRedirect(normalized, Boolean(alias && target), src);

  if (!alias) notFound();
  if (!target) notFound();

  const host = new URL(target).host.replace(/^www\./, '');
  return <RedirectView alias={alias.alias} target={target} host={host} />;
}
