import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Download, ExternalLink, QrCode } from 'lucide-react';

import { CopyButton, StatusBadge } from '@/components/aliases/aliases-section';
import { HitChart } from '@/components/dashboard/hit-chart';
import { Breakdown } from '@/components/dashboard/traffic-breakdown';
import { getSessionAccess } from '@/lib/access';
import { normalizeSlug } from '@/lib/alias';
import { dayKey, formatDate, formatShortDay, resolveRange } from '@/lib/date';
import { isDemoSource } from '@/lib/env';
import {
  BROWSER_LABEL,
  DEVICE_LABEL,
  SYSTEM_LABEL,
  countryLabel,
  labelFor,
} from '@/lib/traffic-labels';
import { getRepository } from '@/lib/repo';
import {
  UnauthorizedError,
  type Alias,
  type AliasTrafficDetail,
} from '@/lib/repo/types';
import { getSession } from '@/lib/session';
import {
  cardClass,
  eyebrowClass,
  ghostButtonClass,
  metaLabelClass,
  secondaryButtonClass,
} from '@/lib/styles';

const EMPTY_TRAFFIC: AliasTrafficDetail = {
  alias: '',
  hits_7d: 0,
  hits_30d: 0,
  hits_total: 0,
  expired_30d: 0,
  qr_downloads_30d: 0,
  last_hit_day: null,
  days: [],
  channels: [],
  referrers: [],
  devices: [],
  systems: [],
  browsers: [],
  countries: [],
};

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <p className={metaLabelClass}>{label}</p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className="tnum font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-ink">
          {value.toLocaleString('en-GB')}
        </span>
        <span className="text-[11.5px] text-ink-soft/80">{hint}</span>
      </p>
    </div>
  );
}

const dateInputClass =
  'h-10 rounded-[10px] border border-line bg-surface px-3 text-[14px] text-ink outline-none transition hover:border-ink-soft/25 focus:border-brand-300 focus:ring-[3px] focus:ring-brand-100/80';

export async function AliasStatsView({
  rawAlias,
  rawFrom,
  rawTo,
}: {
  rawAlias: string;
  rawFrom?: string;
  rawTo?: string;
}) {
  const range = resolveRange(rawFrom, rawTo);
  const today = dayKey();
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard');

  const access = await getSessionAccess(session);
  if (!access.approved) redirect('/dashboard');

  // The alias can arrive from the query string (already decoded) or from the
  // old /dashboard/[alias] path (possibly still percent-encoded). Try both the
  // literal value and the decoded one so historical aliases with slashes,
  // spaces or other special characters still resolve.
  const literal = rawAlias.replace(/^\/+|\/+$/g, '').toLowerCase();
  const slug = normalizeSlug(rawAlias);

  let alias: Alias | null = null;
  let traffic: AliasTrafficDetail | null = null;

  try {
    const repository = await getRepository(session);
    alias = await repository.findAnyByAlias(literal);
    if (!alias && slug !== literal) alias = await repository.findAnyByAlias(slug);
    if (alias) traffic = await repository.trafficFor(alias.alias, range);
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect('/api/auth/session-expired');
  }

  if (!alias) notFound();

  const stats = traffic ?? EMPTY_TRAFFIC;
  const qrPath = `/api/qr?alias=${encodeURIComponent(alias.alias)}`;
  const encodeNote = `cit.to/${alias.alias}?src=qr`;

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft transition hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        All short links
      </Link>

      <header className="border-b border-line pb-6">
        <p className={eyebrowClass}>Alias statistics</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="font-display text-[26px] font-bold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[30px]">
            <span className="text-ink-soft/45">cit.to/</span>
            {alias.alias}
          </h1>
          <StatusBadge alias={alias} />
        </div>

        <div className="mt-3 flex min-w-0 items-center gap-1">
          <span className="truncate text-[13px] text-ink-soft" title={alias.value}>
            {alias.value}
          </span>
          <CopyButton value={alias.value} />
          <a
            href={alias.value}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="Open destination"
            title="Open destination"
            className={ghostButtonClass}
          >
            <ExternalLink className="size-3.5" />
          </a>
        </div>

        <p className="tnum mt-2 text-[12px] text-ink-soft/80">
          {formatDate(alias.start_date)} → {formatDate(alias.end_date)}
          {alias.created_by ? ` · created by ${alias.created_by}` : ''}
        </p>
      </header>

      <form
        method="get"
        action="/dashboard/stats"
        className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5"
      >
        <input type="hidden" name="alias" value={alias.alias} />
        <label className="flex flex-col gap-1.5">
          <span className={metaLabelClass}>From</span>
          <input
            type="date"
            name="from"
            defaultValue={range.from}
            max={today}
            className={dateInputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={metaLabelClass}>To</span>
          <input
            type="date"
            name="to"
            defaultValue={range.to}
            max={today}
            className={dateInputClass}
          />
        </label>
        <button type="submit" className={secondaryButtonClass}>
          Apply range
        </button>
        <Link
          href={`/dashboard/stats?alias=${encodeURIComponent(alias.alias)}`}
          className="ml-auto text-[12.5px] text-ink-soft underline-offset-2 transition hover:text-ink hover:underline"
        >
          Reset to last 30 days
        </Link>
      </form>

      <section
        aria-label="Traffic summary"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-4"
      >
        <Stat label="Hits · 30d" value={stats.hits_30d} hint="redirects" />
        <Stat label="Hits · 7d" value={stats.hits_7d} hint="this week" />
        <Stat label="Expired · 30d" value={stats.expired_30d} hint="missed" />
        <Stat label="QR · 30d" value={stats.qr_downloads_30d} hint="downloads" />
      </section>

      <section className={cardClass + ' p-4 sm:p-5'}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className={metaLabelClass}>Daily hits</p>
            <h2 className="mt-1 font-display text-[16px] font-bold text-ink">
              {formatDate(range.from)} → {formatDate(range.to)}
            </h2>
          </div>
          <a
            href={`/api/export/hits?days=30&alias=${encodeURIComponent(alias.alias)}`}
            className={secondaryButtonClass}
          >
            <Download className="size-4" />
            Export CSV
          </a>
        </div>

        <HitChart
          days={stats.days}
          endLabel={range.to === today ? 'Today' : formatShortDay(range.to)}
        />

        <p className="tnum mt-4 text-[11.5px] text-ink-soft/80">
          {stats.hits_total.toLocaleString('en-GB')} hits all time
          {stats.last_hit_day ? ` · last followed ${formatDate(stats.last_hit_day)}` : ''}
        </p>
      </section>

      <p className="tnum text-[12px] text-ink-soft/80">
        Device, system, browser, country, referrer and channel counts cover{' '}
        {formatDate(range.from)} → {formatDate(range.to)}.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Breakdown
          title="Device type"
          hint="From the browser user agent. Only the device type is stored, not the full agent."
          rows={stats.devices}
          formatName={(name) => labelFor(DEVICE_LABEL, name)}
          empty="No device data yet."
        />
        <Breakdown
          title="Country"
          hint="From the visitor IP country lookup. Only the country code is stored, not the IP address."
          rows={stats.countries}
          formatName={countryLabel}
          empty="No country data yet."
        />
        <Breakdown
          title="Operating system"
          hint="The platform reported by the browser user agent."
          rows={stats.systems}
          formatName={(name) => labelFor(SYSTEM_LABEL, name)}
          empty="No system data yet."
        />
        <Breakdown
          title="Browser"
          hint="The browser or in-app viewer that opened the link."
          rows={stats.browsers}
          formatName={(name) => labelFor(BROWSER_LABEL, name)}
          empty="No browser data yet."
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Breakdown
          title="Referrers"
          hint="Where the click came from, host only — no full URLs are stored."
          rows={stats.referrers}
          empty="No referrers recorded yet."
        />
        <Breakdown
          title="Channels"
          hint="Set by a ?src= parameter. QR codes are tagged at generation, so print and email stay apart."
          rows={stats.channels}
          empty="No channel tags yet."
        />
      </div>

      <section className={cardClass + ' grid gap-4 p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:p-5'}>
        <div className="w-fit rounded-xl border border-line bg-white p-2">
          <img
            src={`${qrPath}&size=132&count=0`}
            alt={`QR code for cit.to/${alias.alias}`}
            width={132}
            height={132}
            className="size-[132px]"
          />
        </div>

        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-[15px] font-bold text-ink">
            <QrCode className="size-4 text-brand-700" />
            QR code
          </p>
          <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-ink-soft">
            Encodes <span className="font-mono text-[11.5px] text-ink">{encodeNote}</span>, so every
            scan lands in the Channels breakdown as <span className="font-medium">qr</span>. Downloads
            are counted separately from scans.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a href={`${qrPath}&format=svg&size=512`} className={secondaryButtonClass}>
              <Download className="size-4" />
              Download SVG
            </a>
            <a href={`${qrPath}&format=png&size=1024`} className={secondaryButtonClass}>
              <Download className="size-4" />
              PNG
            </a>
          </div>

          <p className="tnum mt-2 text-[11.5px] text-ink-soft/80">
            {stats.qr_downloads_30d.toLocaleString('en-GB')} downloads in the last 30 days
            {isDemoSource ? ' · demo counters' : ''}
          </p>
        </div>
      </section>
    </div>
  );
}
