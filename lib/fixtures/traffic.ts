import { daysBack } from '../date';
import type { HitTally } from '../repo/types';
import { DEMO_ALIASES } from './aliases';

/**
 * Deterministic demo traffic: 62 days of daily rollups per alias, so the stats
 * surface has something honest-looking to render before a database exists.
 * Nothing here is real, and every number resets with the in-memory store.
 */

const WINDOW_DAYS = 62;

const VOLUME: Record<string, number> = {
  daftartm: 128,
  apply: 84,
  admissions: 66,
  openhouse: 62,
  library: 58,
  orientation: 55,
  siakad: 51,
  rereg: 47,
  elearning: 44,
  pay: 39,
  wifi: 33,
  calendar: 29,
  events: 26,
  thesis: 22,
  tuition: 21,
  internship: 19,
  parents: 17,
  'kk-sby': 16,
  survey: 15,
  newsletter: 14,
  'exam-schedule': 12,
  dorm2026: 11,
  campusmap: 10,
  'it-helpdesk': 9,
  scholarship: 8,
  chapel: 7,
  sports: 6,
  alumni: 6,
  career: 5,
  feedback: 5,
  studentcard: 5,
  'graduation-2026-ceremony-livestream': 4,
};

/** Aliases that were printed as posters, so a share of traffic scans a QR code. */
const POSTER = new Set([
  'daftartm',
  'openhouse',
  'orientation',
  'dorm2026',
  'survey',
  'scholarship',
  'newsletter',
  'apply',
  'kk-sby',
]);

const DEVICES: [string, number][] = [
  ['mobile', 60],
  ['desktop', 31],
  ['tablet', 7],
  ['bot', 2],
];

const SYSTEMS: [string, number][] = [
  ['android', 42],
  ['ios', 29],
  ['windows', 14],
  ['macos', 7],
  ['linux', 5],
  ['other', 3],
];

const BROWSERS: [string, number][] = [
  ['chrome', 43],
  ['safari', 24],
  ['whatsapp', 12],
  ['instagram', 8],
  ['firefox', 4],
  ['edge', 3],
  ['samsung', 3],
  ['other', 3],
];

const COUNTRIES: [string, number][] = [
  ['ID', 88],
  ['SG', 4],
  ['MY', 2],
  ['AU', 2],
  ['US', 2],
  ['JP', 1],
  ['NL', 1],
];

const REFERRERS: [string, number][] = [
  ['direct', 34],
  ['mail.google.com', 18],
  ['wa.me', 14],
  ['instagram.com', 9],
  ['qr', 8],
  ['google.com', 6],
  ['calvin.ac.id', 5],
  ['facebook.com', 3],
  ['linkedin.com', 2],
];

const WEEKDAY_FACTOR = [0.34, 1, 1.06, 1.04, 1.01, 0.94, 0.52];

function seedFor(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weighted(rand: () => number, entries: [string, number][]): string {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rand() * total;
  for (const [name, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return entries[0][0];
}

function split(rand: () => number, total: number, picks: string[]): Record<string, number> {
  const shares = picks.map(() => 0.35 + rand());
  const sum = shares.reduce((acc, share) => acc + share, 0);
  const counts: Record<string, number> = {};
  picks.forEach((name, index) => {
    const value = Math.max(1, Math.round((total * shares[index]) / sum));
    counts[name] = (counts[name] ?? 0) + value;
  });
  return counts;
}

export function buildDemoTraffic(now: Date = new Date()): HitTally[] {
  const window = daysBack(WINDOW_DAYS, now);
  const tallies: HitTally[] = [];

  for (const alias of DEMO_ALIASES) {
    const rand = mulberry32(seedFor(alias.alias));
    const base = VOLUME[alias.alias] ?? 3 + Math.floor(rand() * 7);
    const poster = POSTER.has(alias.alias);
    let momentum = 0.85 + rand() * 0.3;

    for (const day of window) {
      momentum = Math.min(1.6, Math.max(0.4, momentum + (rand() - 0.5) * 0.2));

      const started = !alias.start_date || day >= alias.start_date;
      const ended = Boolean(alias.end_date && day > (alias.end_date as string));
      const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
      const noise = 0.82 + rand() * 0.36;

      if (!started) continue;

      if (!ended) {
        const hits = Math.round(base * momentum * WEEKDAY_FACTOR[weekday] * noise);
        if (hits <= 0) continue;
        const referrers = split(rand, hits, [
          weighted(rand, REFERRERS),
          weighted(rand, REFERRERS),
          weighted(rand, REFERRERS),
          'direct',
        ]);
        const channels: Record<string, number> = poster
          ? { qr: Math.round(hits * (0.28 + rand() * 0.22)) }
          : { link: Math.round(hits * 0.75) };
        const devices = split(rand, hits, [
          weighted(rand, DEVICES),
          weighted(rand, DEVICES),
          weighted(rand, DEVICES),
          weighted(rand, DEVICES),
        ]);
        const systems = split(rand, hits, [
          weighted(rand, SYSTEMS),
          weighted(rand, SYSTEMS),
          weighted(rand, SYSTEMS),
          weighted(rand, SYSTEMS),
        ]);
        const browsers = split(rand, hits, [
          weighted(rand, BROWSERS),
          weighted(rand, BROWSERS),
          weighted(rand, BROWSERS),
          weighted(rand, BROWSERS),
        ]);
        const countries = split(rand, hits, [
          weighted(rand, COUNTRIES),
          weighted(rand, COUNTRIES),
          weighted(rand, COUNTRIES),
          weighted(rand, COUNTRIES),
        ]);
        tallies.push({
          alias: alias.alias,
          day,
          hits,
          expired: 0,
          missing: 0,
          qr_downloads: poster && rand() > 0.82 ? 1 + Math.floor(rand() * 3) : 0,
          channels,
          referrers,
          devices,
          systems,
          browsers,
          countries,
        });
        continue;
      }

      // Past its end date: people still follow the old flyer, and get a 404.
      const age = Math.round(
        (Date.parse(`${day}T00:00:00Z`) -
          Date.parse(`${alias.end_date as string}T00:00:00Z`)) /
          86_400_000,
      );
      // Still faintly visible years later, the way an old poster is: a stray
      // click every couple of days rather than a clean zero.
      const decay = Math.max(0.06, 1 - age / 240);
      const expired =
        Math.round(base * 0.12 * decay * noise * (0.4 + rand() * 0.8)) + (rand() > 0.45 ? 1 : 0);
      if (expired <= 0) continue;
      tallies.push({
        alias: alias.alias,
        day,
        hits: 0,
        expired,
        missing: 0,
        qr_downloads: 0,
        channels: {},
        referrers: { direct: expired },
        devices: {},
        systems: {},
        browsers: {},
        countries: {},
      });
    }
  }

  return tallies;
}
