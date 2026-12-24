import { cacheAliases } from '../alias-cache';
import { API_BASE_URL } from '../env';
import { normalizeDate, rangeDays } from '../date';
import {
  AliasError,
  UnauthorizedError,
  type Alias,
  type AliasInput,
  type AliasRepository,
  type AliasTraffic,
  type AliasTrafficDetail,
  type TrafficExportRow,
  type TrafficOverview,
} from './types';

function normalizeTraffic(row: Record<string, unknown>): AliasTraffic {
  return {
    alias: String(row.alias ?? ''),
    hits_7d: Number(row.hits_7d ?? 0),
    hits_30d: Number(row.hits_30d ?? 0),
    hits_total: Number(row.hits_total ?? 0),
    expired_30d: Number(row.expired_30d ?? 0),
    qr_downloads_30d: Number(row.qr_downloads_30d ?? 0),
    last_hit_day: typeof row.last_hit_day === 'string' ? row.last_hit_day : null,
  };
}

function normalizeBreakdown(value: unknown): { name: string; hits: number }[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => {
    const item = entry as Record<string, unknown>;
    return { name: String(item.name ?? ''), hits: Number(item.hits ?? 0) };
  });
}

function normalizeTrafficDetail(row: Record<string, unknown>): AliasTrafficDetail {
  const days = Array.isArray(row.days)
    ? row.days.map((entry) => {
        const item = entry as Record<string, unknown>;
        return {
          day: String(item.day ?? ''),
          hits: Number(item.hits ?? 0),
          expired: Number(item.expired ?? 0),
        };
      })
    : [];

  return {
    ...normalizeTraffic(row),
    range_hits: Number(row.range_hits ?? 0),
    range_expired: Number(row.range_expired ?? 0),
    range_qr_downloads: Number(row.range_qr_downloads ?? 0),
    days,
    channels: normalizeBreakdown(row.channels),
    referrers: normalizeBreakdown(row.referrers),
    devices: normalizeBreakdown(row.devices),
    systems: normalizeBreakdown(row.systems),
    browsers: normalizeBreakdown(row.browsers),
    countries: normalizeBreakdown(row.countries),
  };
}

function normalizeRow(row: Record<string, unknown>): Alias {
  return {
    id: Number(row.id ?? 0),
    alias: String(row.alias ?? ''),
    value: String(row.value ?? ''),
    start_date: normalizeDate(typeof row.start_date === 'string' ? row.start_date : null),
    end_date: normalizeDate(typeof row.end_date === 'string' ? row.end_date : null),
    description: typeof row.description === 'string' ? row.description : null,
    created_by: typeof row.created_by === 'string' ? row.created_by : null,
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function messageFrom(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

export function httpRepository(token: string): AliasRepository {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
    if (response.status === 401) throw new UnauthorizedError();
    return response;
  }

  return {
    async list() {
      const response = await call('/url_redirects');
      const body = await readJson(response);
      if (!response.ok) {
        throw new AliasError(messageFrom(body, 'Could not load short links.'), response.status);
      }
      if (!Array.isArray(body)) return [];
      const rows = body.map((row) => normalizeRow(row as Record<string, unknown>));
      // Warm the redirect cache so public links still resolve if the API drops.
      cacheAliases(rows);
      return rows;
    },

    async findAnyByAlias(slug) {
      const rows = await this.list();
      const target = slug.toLowerCase();
      return rows.find((row) => row.alias.toLowerCase() === target) ?? null;
    },

    async findByAlias(slug) {
      const response = await fetch(`${API_BASE_URL}/redirect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ alias: slug }),
        cache: 'no-store',
      });
      if (!response.ok) return null;
      const body = await readJson(response);
      if (!body || typeof body !== 'object') return null;
      return normalizeRow(body as Record<string, unknown>);
    },

    async create(input: AliasInput, _owner?: string) {
      const response = await call('/url_redirects', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const body = await readJson(response);
      if (!response.ok) {
        throw new AliasError(messageFrom(body, 'Could not save that short link.'), response.status);
      }
      if (body && typeof body === 'object' && 'id' in body) {
        return normalizeRow(body as Record<string, unknown>);
      }
      const rows = await this.list();
      const created = rows.find((row) => row.alias.toLowerCase() === input.alias.toLowerCase());
      if (!created) throw new AliasError('The link was saved but could not be read back.', 500);
      return created;
    },

    async update(id: number, input: AliasInput) {
      const response = await call(`/url_redirects/${id}`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const body = await readJson(response);
      if (!response.ok) {
        throw new AliasError(messageFrom(body, 'Could not update that short link.'), response.status);
      }
      return {
        id,
        alias: input.alias,
        value: input.value,
        start_date: input.start_date,
        end_date: input.end_date,
        description: null,
        created_by: null,
        created_at: '',
        updated_at: new Date().toISOString(),
      };
    },

    async remove(id: number) {
      const response = await call(`/url_redirects/${id}`, { method: 'DELETE' });
      const body = await readJson(response);
      if (!response.ok) {
        throw new AliasError(messageFrom(body, 'Could not delete that short link.'), response.status);
      }
    },

    // Redirect hits are counted by the API inside POST /redirect. QR downloads
    // and any app-side hit are sent to POST /hits.
    async recordHit(hit) {
      try {
        await fetch(`${API_BASE_URL}/hits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            alias: hit.alias,
            outcome: hit.outcome,
            kind: hit.kind ?? 'redirect',
            channel: hit.channel ?? null,
            referrer: hit.referrer ?? null,
          }),
          cache: 'no-store',
        });
      } catch {
        // Traffic reporting must never break a redirect or a QR download.
      }
    },

    async traffic() {
      const response = await call('/url_redirects/traffic');
      const body = await readJson(response);
      if (!response.ok) {
        throw new AliasError(messageFrom(body, 'Could not load traffic.'), response.status);
      }
      if (!Array.isArray(body)) return [];
      return body.map((row) => normalizeTraffic(row as Record<string, unknown>));
    },

    async trafficFor(slug, range) {
      const query = range
        ? `from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
        : 'days=30';
      const response = await call(`/url_redirects/${encodeURIComponent(slug)}/traffic?${query}`);
      if (response.status === 404) return null;
      const body = await readJson(response);
      if (!response.ok || !body || typeof body !== 'object') {
        throw new AliasError(messageFrom(body, 'Could not load traffic.'), response.status);
      }
      const detail = normalizeTrafficDetail(body as Record<string, unknown>);
      if (range) {
        const byDay = new Map(detail.days.map((entry) => [entry.day, entry]));
        detail.days = rangeDays(range.from, range.to).map(
          (day) => byDay.get(day) ?? { day, hits: 0, expired: 0 },
        );
      }
      return detail;
    },

    async trafficOverview(range) {
      const query = range
        ? `from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
        : 'days=30';
      const response = await call(`/url_redirects/traffic/overview?${query}`);
      const body = await readJson(response);
      if (!response.ok || !body || typeof body !== 'object') {
        throw new AliasError(
          messageFrom(body, 'Could not load traffic overview.'),
          response.status,
        );
      }
      const row = body as Record<string, unknown>;
      const overview: TrafficOverview = {
        hits: Number(row.hits ?? 0),
        qr_downloads: Number(row.qr_downloads ?? 0),
        devices: normalizeBreakdown(row.devices),
        systems: normalizeBreakdown(row.systems),
        browsers: normalizeBreakdown(row.browsers),
        countries: normalizeBreakdown(row.countries),
        top: normalizeBreakdown(row.top),
      };
      return overview;
    },

    async trafficExport(range) {
      const query = `from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`;
      const response = await call(`/url_redirects/traffic/export?${query}`);
      const body = await readJson(response);
      if (!response.ok || !Array.isArray(body)) {
        throw new AliasError(messageFrom(body, 'Could not export traffic.'), response.status);
      }
      return body.map((entry) => {
        const row = entry as Record<string, unknown>;
        return {
          alias: String(row.alias ?? ''),
          hits: Number(row.hits ?? 0),
          expired: Number(row.expired ?? 0),
          missing: Number(row.missing ?? 0),
          qr_downloads: Number(row.qr_downloads ?? 0),
          channels: normalizeBreakdown(row.channels),
          countries: normalizeBreakdown(row.countries),
        } satisfies TrafficExportRow;
      });
    },

    async trafficDays(days = 30) {
      const response = await call(`/traffic/days?days=${days}`);
      const body = await readJson(response);
      if (!response.ok) {
        throw new AliasError(messageFrom(body, 'Could not load traffic.'), response.status);
      }
      if (!Array.isArray(body)) return [];
      return body.map((row) => {
        const item = row as Record<string, unknown>;
        return {
          alias: String(item.alias ?? ''),
          day: String(item.day ?? ''),
          hits: Number(item.hits ?? 0),
          expired: Number(item.expired ?? 0),
          missing: Number(item.missing ?? 0),
          qr_downloads: Number(item.qr_downloads ?? 0),
        };
      });
    },
  };
}
