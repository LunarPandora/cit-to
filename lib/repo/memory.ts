import { buildDemoTraffic } from '../fixtures/traffic';
import { DEMO_ALIASES } from '../fixtures/aliases';
import { dayKey, daysBack, normalizeDate, rangeDays, shiftDay } from '../date';
import { DEMO_USER } from '../fixtures/user';
import {
  AliasError,
  type Alias,
  type AliasInput,
  type AliasRepository,
  type AliasTraffic,
  type AliasTrafficDetail,
  type HitTally,
  type TrafficDay,
  type TrafficExportRow,
  type TrafficOverview,
} from './types';

type Store = {
  rows: Alias[];
  nextId: number;
  traffic: HitTally[];
  index: Map<string, HitTally>;
};

const globalStore = globalThis as unknown as { __citDemoStore?: Store };

const tallyKey = (alias: string, day: string) => `${alias.toLowerCase()}|${day}`;

function store(): Store {
  if (!globalStore.__citDemoStore) {
    const traffic = buildDemoTraffic();
    globalStore.__citDemoStore = {
      rows: DEMO_ALIASES.map((alias) => ({
        ...alias,
        start_date: normalizeDate(alias.start_date),
        end_date: normalizeDate(alias.end_date),
      })),
      nextId: DEMO_ALIASES.length + 1,
      traffic,
      index: new Map(traffic.map((tally) => [tallyKey(tally.alias, tally.day), tally])),
    };
  }
  return globalStore.__citDemoStore;
}

function isLive(alias: Alias, now = new Date()): boolean {
  const today = dayKey(now);
  if (alias.start_date && alias.start_date > today) return false;
  if (alias.end_date && alias.end_date < today) return false;
  return true;
}

function tallyFor(state: Store, alias: string, day: string): HitTally {
  const key = tallyKey(alias, day);
  const existing = state.index.get(key);
  if (existing) return existing;
  const created: HitTally = {
    alias,
    day,
    hits: 0,
    expired: 0,
    missing: 0,
    qr_downloads: 0,
    channels: {},
    referrers: {},
    devices: {},
    systems: {},
    browsers: {},
    countries: {},
  };
  state.traffic.push(created);
  state.index.set(key, created);
  return created;
}

function summarize(name: string, tallies: HitTally[]): AliasTraffic {
  const today = dayKey();
  const weekCut = shiftDay(today, -6);
  const monthCut = shiftDay(today, -29);

  let hits7 = 0;
  let hits30 = 0;
  let expired30 = 0;
  let qr30 = 0;
  let hitsTotal = 0;
  let lastDay: string | null = null;

  for (const tally of tallies) {
    hitsTotal += tally.hits;
    if (tally.hits > 0 || tally.expired > 0) {
      if (!lastDay || tally.day > lastDay) lastDay = tally.day;
    }
    if (tally.day >= monthCut && tally.day <= today) {
      hits30 += tally.hits;
      expired30 += tally.expired;
      qr30 += tally.qr_downloads;
    }
    if (tally.day >= weekCut && tally.day <= today) hits7 += tally.hits;
  }

  return {
    alias: name,
    hits_7d: hits7,
    hits_30d: hits30,
    hits_total: hitsTotal,
    expired_30d: expired30,
    qr_downloads_30d: qr30,
    last_hit_day: lastDay,
  };
}

/** Merges the per-day channel/referrer maps into ranked lists. */
function breakdown(
  tallies: HitTally[],
  key: 'channels' | 'referrers' | 'devices' | 'systems' | 'browsers' | 'countries',
) {
  const totals = new Map<string, number>();
  for (const tally of tallies) {
    for (const [name, count] of Object.entries(tally[key] ?? {})) {
      totals.set(name, (totals.get(name) ?? 0) + count);
    }
  }
  return [...totals.entries()]
    .map(([name, hits]) => ({ name, hits }))
    .sort((a, b) => b.hits - a.hits);
}

export function memoryRepository(): AliasRepository {
  return {
    async list() {
      return store().rows.map((row) => ({ ...row }));
    },

    async findByAlias(slug) {
      const target = slug.toLowerCase();
      const match = store().rows.find((row) => row.alias.toLowerCase() === target);
      return match && isLive(match) ? { ...match } : null;
    },

    async findAnyByAlias(slug) {
      const target = slug.toLowerCase();
      const match = store().rows.find((row) => row.alias.toLowerCase() === target);
      return match ? { ...match } : null;
    },

    async create(input: AliasInput, owner?: string) {
      const state = store();
      if (state.rows.some((row) => row.alias.toLowerCase() === input.alias.toLowerCase())) {
        throw new AliasError('That short URL is already taken.');
      }
      const now = new Date().toISOString();
      const row: Alias = {
        id: state.nextId++,
        alias: input.alias,
        value: input.value,
        start_date: input.start_date,
        end_date: input.end_date,
        description: null,
        created_by: owner ?? DEMO_USER.email,
        created_at: now,
        updated_at: now,
      };
      state.rows = [row, ...state.rows];
      return { ...row };
    },

    async update(id: number, input: AliasInput) {
      const state = store();
      const index = state.rows.findIndex((row) => row.id === id);
      if (index === -1) throw new AliasError('That short URL no longer exists.', 404);
      if (
        state.rows.some(
          (row) => row.id !== id && row.alias.toLowerCase() === input.alias.toLowerCase(),
        )
      ) {
        throw new AliasError('That short URL is already taken.');
      }
      const updated: Alias = {
        ...state.rows[index],
        alias: input.alias,
        value: input.value,
        start_date: input.start_date,
        end_date: input.end_date,
        updated_at: new Date().toISOString(),
      };
      state.rows[index] = updated;
      return { ...updated };
    },

    async remove(id: number) {
      const state = store();
      const next = state.rows.filter((row) => row.id !== id);
      if (next.length === state.rows.length) {
        throw new AliasError('That short URL no longer exists.', 404);
      }
      state.rows = next;
    },

    async recordHit(hit) {
      const state = store();
      const alias = hit.alias.toLowerCase();
      const tally = tallyFor(state, alias, dayKey());

      if (hit.kind === 'qr_download') {
        tally.qr_downloads += 1;
      } else if (hit.outcome === 'ok') {
        tally.hits += 1;
      } else if (hit.outcome === 'expired') {
        tally.expired += 1;
      } else {
        tally.missing += 1;
      }

      if (hit.channel) {
        tally.channels[hit.channel] = (tally.channels[hit.channel] ?? 0) + 1;
      }
      if (hit.referrer) {
        tally.referrers[hit.referrer] = (tally.referrers[hit.referrer] ?? 0) + 1;
      }
      if (hit.device) {
        const devices = (tally.devices ??= {});
        devices[hit.device] = (devices[hit.device] ?? 0) + 1;
      }
      if (hit.os) {
        const systems = (tally.systems ??= {});
        systems[hit.os] = (systems[hit.os] ?? 0) + 1;
      }
      if (hit.browser) {
        const browsers = (tally.browsers ??= {});
        browsers[hit.browser] = (browsers[hit.browser] ?? 0) + 1;
      }
      if (hit.country) {
        const countries = (tally.countries ??= {});
        countries[hit.country] = (countries[hit.country] ?? 0) + 1;
      }
    },

    async traffic() {
      const grouped = new Map<string, { name: string; tallies: HitTally[] }>();
      for (const tally of store().traffic) {
        const key = tally.alias.toLowerCase();
        const entry = grouped.get(key) ?? { name: tally.alias, tallies: [] };
        entry.tallies.push(tally);
        grouped.set(key, entry);
      }
      return [...grouped.values()].map((entry) => summarize(entry.name, entry.tallies));
    },

    async trafficFor(slug, range) {
      const state = store();
      const target = slug.toLowerCase();
      const row = state.rows.find((item) => item.alias.toLowerCase() === target);
      if (!row) return null;

      const tallies = state.traffic.filter((tally) => tally.alias.toLowerCase() === target);
      const window = range ? rangeDays(range.from, range.to) : daysBack(30);
      const inWindow = new Set(window);
      const recent = tallies.filter((tally) => inWindow.has(tally.day));
      const byDay = new Map(recent.map((tally) => [tally.day, tally]));

      const rangeTotals = recent.reduce(
        (acc, tally) => ({
          hits: acc.hits + tally.hits,
          expired: acc.expired + tally.expired,
          qr_downloads: acc.qr_downloads + tally.qr_downloads,
        }),
        { hits: 0, expired: 0, qr_downloads: 0 },
      );

      const detail: AliasTrafficDetail = {
        ...summarize(row.alias, tallies),
        range_hits: rangeTotals.hits,
        range_expired: rangeTotals.expired,
        range_qr_downloads: rangeTotals.qr_downloads,
        days: window.map((day) => ({
          day,
          hits: byDay.get(day)?.hits ?? 0,
          expired: byDay.get(day)?.expired ?? 0,
        })),
        channels: breakdown(recent, 'channels'),
        referrers: breakdown(recent, 'referrers'),
        devices: breakdown(recent, 'devices'),
        systems: breakdown(recent, 'systems'),
        browsers: breakdown(recent, 'browsers'),
        countries: breakdown(recent, 'countries'),
      };

      return detail;
    },

    async trafficOverview(range) {
      const state = store();
      const window = new Set(range ? rangeDays(range.from, range.to) : daysBack(30));
      const recent = state.traffic.filter((tally) => window.has(tally.day));
      let hits = 0;
      let qrDownloads = 0;
      for (const tally of recent) {
        hits += tally.hits;
        qrDownloads += tally.qr_downloads;
      }

      const canonical = new Map(state.rows.map((row) => [row.alias.toLowerCase(), row.alias]));
      const byAlias = new Map<string, { name: string; hits: number }>();
      for (const tally of recent) {
        if (tally.hits <= 0) continue;
        const key = tally.alias.toLowerCase();
        if (!canonical.has(key)) continue;
        const entry = byAlias.get(key) ?? { name: canonical.get(key) ?? tally.alias, hits: 0 };
        entry.hits += tally.hits;
        byAlias.set(key, entry);
      }
      const top = [...byAlias.values()].sort((a, b) => b.hits - a.hits).slice(0, 5);

      const overview: TrafficOverview = {
        hits,
        qr_downloads: qrDownloads,
        devices: breakdown(recent, 'devices'),
        systems: breakdown(recent, 'systems'),
        browsers: breakdown(recent, 'browsers'),
        countries: breakdown(recent, 'countries'),
        top,
      };
      return overview;
    },

    async trafficExport(range) {
      const state = store();
      const window = new Set(rangeDays(range.from, range.to));
      const canonical = new Map(state.rows.map((row) => [row.alias.toLowerCase(), row.alias]));
      const grouped = new Map<string, HitTally[]>();
      for (const tally of state.traffic) {
        if (!window.has(tally.day)) continue;
        if (tally.hits + tally.expired + tally.missing + tally.qr_downloads === 0) continue;
        const key = tally.alias.toLowerCase();
        const list = grouped.get(key) ?? [];
        list.push(tally);
        grouped.set(key, list);
      }

      const rows: TrafficExportRow[] = [...grouped.entries()].map(([key, tallies]) => {
        const totals = tallies.reduce(
          (acc, tally) => ({
            hits: acc.hits + tally.hits,
            expired: acc.expired + tally.expired,
            missing: acc.missing + tally.missing,
            qr_downloads: acc.qr_downloads + tally.qr_downloads,
          }),
          { hits: 0, expired: 0, missing: 0, qr_downloads: 0 },
        );
        return {
          alias: canonical.get(key) ?? tallies[0]?.alias ?? key,
          ...totals,
          channels: breakdown(tallies, 'channels'),
          countries: breakdown(tallies, 'countries'),
        };
      });

      return rows.sort((a, b) => a.alias.localeCompare(b.alias));
    },

    async trafficDays(days = 30) {
      const window = new Set(daysBack(days));
      const rows: TrafficDay[] = store()
        .traffic.filter((tally) => window.has(tally.day))
        .map(({ alias, day, hits, expired, missing, qr_downloads }) => ({
          alias,
          day,
          hits,
          expired,
          missing,
          qr_downloads,
        }));
      return rows.sort((a, b) =>
        a.day === b.day ? a.alias.localeCompare(b.alias) : b.day.localeCompare(a.day),
      );
    },
  };
}
