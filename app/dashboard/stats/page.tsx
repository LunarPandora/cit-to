import type { Metadata } from 'next';

import { AliasStatsView } from '@/components/dashboard/alias-stats';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Alias statistics' };

export default async function AliasStatsByQueryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.alias) ? params.alias[0] : params.alias;
  const rawFrom = Array.isArray(params.from) ? params.from[0] : params.from;
  const rawTo = Array.isArray(params.to) ? params.to[0] : params.to;

  // Without ?alias=… the path /dashboard/stats can only mean the alias "stats".
  return (
    <AliasStatsView
      rawAlias={raw === undefined ? 'stats' : String(raw)}
      rawFrom={rawFrom === undefined ? undefined : String(rawFrom)}
      rawTo={rawTo === undefined ? undefined : String(rawTo)}
    />
  );
}
