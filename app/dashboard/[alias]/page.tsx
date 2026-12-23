import type { Metadata } from 'next';

import { AliasStatsView } from '@/components/dashboard/alias-stats';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Alias statistics' };

export default async function AliasStatsPage({
  params,
}: {
  params: Promise<{ alias: string }>;
}) {
  const rawAlias = (await params).alias;

  return <AliasStatsView rawAlias={rawAlias} />;
}
