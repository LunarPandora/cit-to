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

  // Without ?alias=… the path /dashboard/stats can only mean the alias "stats".
  return <AliasStatsView rawAlias={raw === undefined ? 'stats' : String(raw)} />;
}
