import type { Metadata } from 'next';
import { Download, Info } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AliasesSection } from '@/components/aliases/aliases-section';
import { PageHeader } from '@/components/dashboard/page-header';
import { Breakdown } from '@/components/dashboard/traffic-breakdown';
import { getSessionAccess, ownsAlias } from '@/lib/access';
import { applyQuery, parseQuery, type AliasRow } from '@/lib/aliases-view';
import { dayKey, formatDate, resolveRange, validity } from '@/lib/date';
import { isDemoSource } from '@/lib/env';
import { getRepository } from '@/lib/repo';
import {
  UnauthorizedError,
  type Alias,
  type TrafficOverview,
} from '@/lib/repo/types';
import { getSession } from '@/lib/session';
import { BROWSER_LABEL, DEVICE_LABEL, countryLabel, labelFor } from '@/lib/traffic-labels';
import {
  dateInputClass,
  eyebrowClass,
  metaLabelClass,
  secondaryButtonClass,
} from '@/lib/styles';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Short links' };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect('/login?next=/dashboard');

  const access = await getSessionAccess(session);
  const restricted = !access.approved;
  const params = await searchParams;
  const query = parseQuery(params);
  const firstParam = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  const range = resolveRange(firstParam(params.from), firstParam(params.to));
  const today = dayKey();

  let rows: Alias[] = [];
  let overview: TrafficOverview | null = null;
  let loadError: string | null = null;
  let unauthorized = false;

  try {
    const repository = await getRepository(session);
    rows = await repository.list();

    if (restricted) {
      // Pending accounts only see the alias, dates and status. Strip the rest
      // before the rows reach the client payload.
      rows = rows.map(
        (row) =>
          ({
            id: row.id,
            alias: row.alias,
            value: '',
            start_date: row.start_date,
            end_date: row.end_date,
            description: null,
            created_by: null,
            created_at: '',
            updated_at: '',
            hits_7d: 0,
            hits_30d: 0,
            hits_total: 0,
            last_hit_day: null,
            can_delete: false,
          }) as AliasRow,
      );
    } else {
      const traffic = await repository.traffic();
      const byAlias = new Map(traffic.map((entry) => [entry.alias.toLowerCase(), entry]));
      overview = await repository.trafficOverview(range).catch(() => null);
      rows = rows.map((row) => {
        const entry = byAlias.get(row.alias.toLowerCase());
        return Object.assign(row, {
          hits_7d: entry?.hits_7d ?? 0,
          hits_30d: entry?.hits_30d ?? 0,
          hits_total: entry?.hits_total ?? 0,
          last_hit_day: entry?.last_hit_day ?? null,
          can_delete: access.admin || ownsAlias(row, session),
        }) as AliasRow;
      });
    }
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      unauthorized = true;
    } else {
      loadError = error instanceof Error ? error.message : 'Could not load short links.';
    }
  }

  if (unauthorized) redirect('/api/auth/session-expired');

  const view = applyQuery(rows as AliasRow[], query, { aliasOnly: restricted });
  const live = rows.filter((row) => ['active', 'always'].includes(validity(row))).length;
  const scheduled = rows.filter((row) => validity(row) === 'scheduled').length;
  const expired = rows.filter((row) => validity(row) === 'expired').length;

  const stats = restricted
    ? [
        { label: 'Total', value: rows.length, hint: 'in workspace' },
        { label: 'Live', value: live, hint: 'resolving now' },
        { label: 'Scheduled', value: scheduled, hint: 'start later' },
        { label: 'Expired', value: expired, hint: 'retired' },
      ]
    : [
        { label: 'Total', value: rows.length, hint: 'in workspace' },
        { label: 'Live', value: live, hint: 'resolving now' },
        { label: 'Scheduled', value: scheduled, hint: 'start later' },
        { label: 'Expired', value: expired, hint: 'retired' },
        { label: 'Hits · range', value: overview?.hits ?? 0, hint: 'redirects' },
        { label: 'QR · range', value: overview?.qr_downloads ?? 0, hint: 'downloads' },
      ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Short links"
        description={
          restricted
            ? 'Your account is waiting for admin approval. You can see every alias, its start date, expiry date and status. The destination, traffic and actions unlock after approval.'
            : 'Every alias on cit.to, with the dates that decide when it works and the traffic it is still pulling. Search, edit or retire a link without touching the flyer it was printed on.'
        }
        actions={
          restricted ? undefined : (
            <a
              href={`/api/export/hits?from=${range.from}&to=${range.to}`}
              className={secondaryButtonClass}
            >
              <Download className="size-4" />
              Export CSV
            </a>
          )
        }
      />

      {!restricted && overview ? (
        <section aria-label="Traffic overview" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className={eyebrowClass}>Traffic overview</p>
              <h2 className="mt-1 font-display text-[18px] font-bold tracking-[-0.01em] text-ink">
                All links · {formatDate(range.from)} → {formatDate(range.to)}
              </h2>
            </div>

            <form method="get" action="/dashboard" className="flex flex-wrap items-end gap-2">
              {query.q ? <input type="hidden" name="q" value={query.q} /> : null}
              {query.status ? <input type="hidden" name="status" value={query.status} /> : null}
              {query.sort ? (
                <>
                  <input type="hidden" name="sort" value={query.sort} />
                  <input type="hidden" name="dir" value={query.dir} />
                </>
              ) : null}
              {query.per !== 25 ? <input type="hidden" name="per" value={String(query.per)} /> : null}
              <label className="flex flex-col gap-1">
                <span className={metaLabelClass}>From</span>
                <input
                  type="date"
                  name="from"
                  defaultValue={range.from}
                  max={today}
                  className={dateInputClass}
                />
              </label>
              <label className="flex flex-col gap-1">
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
                href={
                  query.q || query.status || query.sort || query.per !== 25
                    ? `/dashboard?${new URLSearchParams({
                        ...(query.q ? { q: query.q } : {}),
                        ...(query.status ? { status: query.status } : {}),
                        ...(query.sort ? { sort: query.sort, dir: query.dir } : {}),
                        ...(query.per !== 25 ? { per: String(query.per) } : {}),
                      }).toString()}`
                    : '/dashboard'
                }
                className="self-center text-[12.5px] text-ink-soft underline-offset-2 transition hover:text-ink hover:underline"
              >
                Reset
              </Link>
            </form>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Breakdown
              title="Top links"
              hint="Links with the most redirects in this range."
              rows={overview.top}
              formatName={(name) => `cit.to/${name}`}
              hrefFor={(name) => `/dashboard/stats?alias=${encodeURIComponent(name)}`}
              empty="No link traffic yet."
              limit={5}
            />
            <Breakdown
              title="Device type"
              hint="From the browser user agent. Only the device type is stored, not the full agent."
              rows={overview.devices}
              formatName={(name) => labelFor(DEVICE_LABEL, name)}
              empty="No device data yet."
            />
            <Breakdown
              title="Browser"
              hint="The browser or in-app viewer that opened the link."
              rows={overview.browsers}
              formatName={(name) => labelFor(BROWSER_LABEL, name)}
              empty="No browser data yet."
            />
            <Breakdown
              title="Country"
              hint="From the visitor IP country lookup. Only the country code is stored, not the IP address."
              rows={overview.countries}
              formatName={countryLabel}
              empty="No country data yet."
            />
          </div>
        </section>
      ) : null}

      <section
        aria-label="Link summary"
        className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card ${
          restricted ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-6'
        }`}
      >
        {stats.map((stat) => (
          <div key={stat.label} className="bg-surface px-4 py-3.5">
            <p className={metaLabelClass}>{stat.label}</p>
            <p className="mt-1.5 flex items-baseline gap-1.5">
              <span className="tnum font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-ink">
                {stat.value.toLocaleString('en-GB')}
              </span>
              <span className="text-[11.5px] text-ink-soft/80">{stat.hint}</span>
            </p>
          </div>
        ))}
      </section>

      {restricted ? (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-amber-900">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <span className="font-medium">Pending approval.</span> An admin must approve your account
            before you can add, edit or delete links, download traffic or export CSV. You can only
            view the link list, dates and status.
          </span>
        </p>
      ) : null}

      {isDemoSource ? (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-amber-900">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <span className="font-medium">Demo data.</span> Links and 62 days of traffic live in
            memory and reset when the server restarts. Set{' '}
            <span className="rounded bg-amber-100/80 px-1 py-px font-mono text-[11px]">
              DATA_SOURCE=api
            </span>{' '}
            once the production database is connected.
          </span>
        </p>
      ) : null}

      {loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <h2 className="font-display text-[15px] font-bold text-rose-900">
            Could not load short links
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-rose-800">{loadError}</p>
        </div>
      ) : (
        <AliasesSection
          rows={view.rows}
          total={view.total}
          query={{ ...query, page: view.page }}
          canManage={!restricted}
          restricted={restricted}
        />
      )}
    </div>
  );
}
