import { Landing } from '@/components/landing';
import { isDemoSource } from '@/lib/env';
import { DEMO_ALIASES } from '@/lib/fixtures/aliases';

const SAMPLE = ['daftartm', 'kk-sby', 'library', 'siakad', 'calendar'];

export default function HomePage() {
  const demoLinks = isDemoSource
    ? DEMO_ALIASES.filter((alias) => SAMPLE.includes(alias.alias)).map((alias) => ({
        alias: alias.alias,
        value: alias.value,
      }))
    : [];

  return <Landing demoLinks={demoLinks} demoSource={isDemoSource} />;
}
