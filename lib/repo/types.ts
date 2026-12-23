export type Alias = {
  id: number;
  alias: string;
  value: string;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AliasInput = {
  alias: string;
  value: string;
  start_date: string | null;
  end_date: string | null;
};

export type HitOutcome = 'ok' | 'expired' | 'missing';

export type HitKind = 'redirect' | 'qr_download';

export type HitInput = {
  alias: string;
  outcome: HitOutcome;
  kind?: HitKind;
  channel?: string | null;
  referrer?: string | null;
  device?: string | null;
  os?: string | null;
  browser?: string | null;
  country?: string | null;
};

/** One day of traffic for one alias: the rollup a stats table would hold. */
export type HitTally = {
  alias: string;
  day: string;
  hits: number;
  expired: number;
  missing: number;
  qr_downloads: number;
  channels: Record<string, number>;
  referrers: Record<string, number>;
  devices: Record<string, number>;
  systems: Record<string, number>;
  browsers: Record<string, number>;
  countries: Record<string, number>;
};

export type AliasTraffic = {
  alias: string;
  hits_7d: number;
  hits_30d: number;
  hits_total: number;
  expired_30d: number;
  qr_downloads_30d: number;
  last_hit_day: string | null;
};

export type Breakdown = { name: string; hits: number }[];

export type AliasTrafficDetail = AliasTraffic & {
  range_hits: number;
  range_expired: number;
  range_qr_downloads: number;
  days: { day: string; hits: number; expired: number }[];
  channels: Breakdown;
  referrers: Breakdown;
  devices: Breakdown;
  systems: Breakdown;
  browsers: Breakdown;
  countries: Breakdown;
};

export type TrafficRange = { from: string; to: string };

/** Visitor breakdown summed over every alias in the day window. */
export type TrafficOverview = {
  hits: number;
  qr_downloads: number;
  devices: Breakdown;
  systems: Breakdown;
  browsers: Breakdown;
  countries: Breakdown;
  /** Top links by redirect hits in the range, highest first. */
  top: Breakdown;
};

/** One alias row for the CSV export, with its channel and country breakdown. */
export type TrafficExportRow = {
  alias: string;
  hits: number;
  expired: number;
  missing: number;
  qr_downloads: number;
  channels: Breakdown;
  countries: Breakdown;
};

export type TrafficDay = {
  alias: string;
  day: string;
  hits: number;
  expired: number;
  missing: number;
  qr_downloads: number;
};

export interface AliasRepository {
  list(): Promise<Alias[]>;
  findByAlias(slug: string): Promise<Alias | null>;
  /** Resolves regardless of start/end dates, so misses can be told apart. */
  findAnyByAlias(slug: string): Promise<Alias | null>;
  create(input: AliasInput, owner?: string): Promise<Alias>;
  update(id: number, input: AliasInput): Promise<Alias>;
  remove(id: number): Promise<void>;
  recordHit(hit: HitInput): Promise<void>;
  traffic(): Promise<AliasTraffic[]>;
  trafficFor(slug: string, range?: TrafficRange): Promise<AliasTrafficDetail | null>;
  trafficOverview(range?: TrafficRange): Promise<TrafficOverview>;
  trafficExport(range: TrafficRange): Promise<TrafficExportRow[]>;
  trafficDays(days?: number): Promise<TrafficDay[]>;
}

export class AliasError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AliasError';
    this.status = status;
  }
}

export class UnauthorizedError extends Error {
  constructor(message = 'Your session has expired. Please sign in again.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}
