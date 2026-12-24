import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ADMIN_EMAILS, GOOGLE_ALLOWED_DOMAINS, isDemoSource } from './env';
import { MAX_NOTIFICATION_ID_LENGTH } from './notifications-shared';
import type { SessionUser } from './session-token';
import {
  isApproved,
  ownsAlias,
  roleLabel,
  sanitizePicture,
  type AccessRole,
  type AccessUser,
  type ActivityEntry,
} from './access-shared';

export * from './access-shared';

export class AccessError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AccessError';
    this.status = status;
  }
}

export type SessionAccess = {
  user: AccessUser;
  role: AccessRole;
  approved: boolean;
  admin: boolean;
};

type AccessData = {
  users: AccessUser[];
  activity: ActivityEntry[];
  nextActivityId: number;
  /** Notification ids already marked as read, keyed by user email. */
  seenNotifications: Record<string, string[]>;
};

type Actor = { email: string; name?: string };

const ACTIVITY_LIMIT = 2000;
const SEEN_NOTIFICATIONS_LIMIT = 500;
const ROLE_RANK: Record<AccessRole, number> = { pending: 0, denied: 0, standard: 1, admin: 2 };

function normalizeSeen(raw: unknown): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [email, ids] of Object.entries(raw as Record<string, unknown>)) {
    if (!email || !Array.isArray(ids)) continue;
    const clean = ids
      .filter(
        (id): id is string =>
          typeof id === 'string' && id.length > 0 && id.length <= MAX_NOTIFICATION_ID_LENGTH,
      )
      .slice(-SEEN_NOTIFICATIONS_LIMIT);
    result[normalizeEmail(email)] = clean;
  }
  return result;
}

const globalState = globalThis as unknown as {
  __citAccess?: AccessData;
  __citAccessChain?: Promise<void>;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeRole(value: unknown): AccessRole {
  return value === 'admin' || value === 'standard' || value === 'denied' ? value : 'pending';
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeUser(raw: Partial<AccessUser>): AccessUser {
  return {
    email: normalizeEmail(String(raw.email ?? '')),
    name: String(raw.name ?? ''),
    picture: sanitizePicture(raw.picture),
    role: normalizeRole(raw.role),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : nowIso(),
    added_by: typeof raw.added_by === 'string' ? raw.added_by : null,
    approved_at: typeof raw.approved_at === 'string' ? raw.approved_at : null,
    approved_by: typeof raw.approved_by === 'string' ? raw.approved_by : null,
    last_login_at: typeof raw.last_login_at === 'string' ? raw.last_login_at : null,
  };
}

function seedData(): AccessData {
  const at = '2026-01-01T00:00:00.000Z';
  const user = (email: string, name: string, role: AccessRole): AccessUser => ({
    email,
    name,
    picture: null,
    role,
    created_at: at,
    added_by: role === 'pending' ? null : 'system',
    approved_at: role === 'pending' ? null : at,
    approved_by: role === 'pending' ? null : 'system',
    last_login_at: null,
  });

  return {
    users: isDemoSource
      ? [
          user('admin@calvin.ac.id', 'Admin', 'admin'),
          user('demo@calvin.ac.id', 'Demo Administrator', 'admin'),
          user('staff@calvin.ac.id', 'Staff', 'standard'),
          user('student@calvin.ac.id', 'Student', 'pending'),
          user('denied@calvin.ac.id', 'Denied User', 'denied'),
        ]
      : [],
    activity: [],
    nextActivityId: 1,
    seenNotifications: {},
  };
}

function dataFile(): string {
  const dir = (process.env.CIT_DATA_DIR || '').trim() || path.join(process.cwd(), '.data');
  return path.join(dir, 'access.json');
}

async function persist(data: AccessData): Promise<void> {
  if (isDemoSource) return;
  const file = dataFile();
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(data, null, 2), 'utf8');
  await rename(temp, file);
}

async function load(): Promise<AccessData> {
  if (globalState.__citAccess) return globalState.__citAccess;

  if (!isDemoSource) {
    try {
      const raw = await readFile(dataFile(), 'utf8');
      const parsed = JSON.parse(raw) as Partial<AccessData>;
      const data: AccessData = {
        users: Array.isArray(parsed.users) ? parsed.users.map((item) => normalizeUser(item)) : [],
        activity: Array.isArray(parsed.activity)
          ? parsed.activity.map((item) => ({ ...item }) as ActivityEntry)
          : [],
        nextActivityId:
          Number.isFinite(parsed.nextActivityId) && Number(parsed.nextActivityId) > 0
            ? Number(parsed.nextActivityId)
            : 1,
        seenNotifications: normalizeSeen(parsed.seenNotifications),
      };
      globalState.__citAccess = data;
      return data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new AccessError('Could not read the cit.to access store.', 500);
      }
    }
  }

  const seeded = seedData();
  globalState.__citAccess = seeded;
  await persist(seeded);
  return seeded;
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const previous = globalState.__citAccessChain ?? Promise.resolve();
  const run = previous.then(task, task);
  globalState.__citAccessChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function mutate<T>(fn: (data: AccessData) => T | Promise<T>): Promise<T> {
  return enqueue(async () => {
    const data = await load();
    const result = await fn(data);
    await persist(data);
    return result;
  });
}

function effectiveRole(email: string, role: AccessRole): AccessRole {
  return ADMIN_EMAILS.includes(email) ? 'admin' : role;
}

function withEffective(user: AccessUser): AccessUser {
  return { ...user, role: effectiveRole(user.email, user.role) };
}

function pushActivity(
  data: AccessData,
  entry: { actor_email: string; actor_name: string; action: string; target: string; detail?: string | null },
): void {
  data.activity.unshift({
    id: data.nextActivityId++,
    at: nowIso(),
    actor_email: entry.actor_email,
    actor_name: entry.actor_name,
    action: entry.action,
    target: entry.target,
    detail: entry.detail ?? null,
  });
  if (data.activity.length > ACTIVITY_LIMIT) data.activity.length = ACTIVITY_LIMIT;
}

function sessionAccess(user: AccessUser): SessionAccess {
  return {
    user,
    role: user.role,
    approved: isApproved(user.role),
    admin: user.role === 'admin',
  };
}

function displayNameFor(email: string): string {
  return (
    email
      .split('@')[0]
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join(' ') || email
  );
}

/** Returns the access record for a signed-in session, creating a pending one if needed. */
export async function getSessionAccess(session: SessionUser): Promise<SessionAccess> {
  const email = normalizeEmail(session.email);
  if (!email) throw new AccessError('Your session has no email address.', 400);

  const existing = (await load()).users.find((user) => user.email === email);
  if (existing) return sessionAccess(withEffective(existing));

  const created = await mutate((data) => {
    const found = data.users.find((user) => user.email === email);
    if (found) return withEffective(found);
    const record: AccessUser = {
      email,
      name: session.name?.trim() || displayNameFor(email),
      picture: sanitizePicture(session.picture),
      role: 'pending',
      created_at: nowIso(),
      added_by: null,
      approved_at: null,
      approved_by: null,
      last_login_at: null,
    };
    data.users.push(record);
    pushActivity(data, {
      actor_email: email,
      actor_name: record.name,
      action: 'user.registered',
      target: email,
      detail: 'Waiting for admin approval',
    });
    return withEffective(record);
  });

  return sessionAccess(created);
}

/** Records a successful sign-in and creates the pending account on first login. */
export async function registerLogin(
  session: Pick<SessionUser, 'email' | 'name' | 'provider' | 'picture'>,
): Promise<SessionAccess> {
  const email = normalizeEmail(session.email);
  if (!email) throw new AccessError('Your session has no email address.', 400);
  const picture = sanitizePicture(session.picture);

  const user = await mutate((data) => {
    let record = data.users.find((item) => item.email === email);
    if (!record) {
      record = {
        email,
        name: session.name?.trim() || displayNameFor(email),
        picture,
        role: 'pending',
        created_at: nowIso(),
        added_by: null,
        approved_at: null,
        approved_by: null,
        last_login_at: null,
      };
      data.users.push(record);
      pushActivity(data, {
        actor_email: email,
        actor_name: record.name,
        action: 'user.registered',
        target: email,
        detail: 'First sign-in, waiting for admin approval',
      });
    } else if (picture && record.picture !== picture) {
      record.picture = picture;
    }
    record.last_login_at = nowIso();
    pushActivity(data, {
      actor_email: email,
      actor_name: record.name,
      action: 'user.login',
      target: email,
      detail: `Signed in with ${session.provider}`,
    });
    return withEffective(record);
  });

  return sessionAccess(user);
}

/** Activity must never break the action it records. */
export async function logActivity(
  actor: Actor,
  action: string,
  target: string,
  detail: string | null = null,
): Promise<void> {
  try {
    const email = normalizeEmail(actor.email);
    await mutate((data) => {
      pushActivity(data, {
        actor_email: email,
        actor_name: actor.name?.trim() || email,
        action,
        target,
        detail,
      });
    });
  } catch (error) {
    console.error('[cit.to] could not write activity log', error);
  }
}

export async function listUsers(): Promise<AccessUser[]> {
  const data = await load();
  return data.users
    .map(withEffective)
    .sort((a, b) =>
      ROLE_RANK[a.role] === ROLE_RANK[b.role]
        ? a.email.localeCompare(b.email)
        : ROLE_RANK[a.role] - ROLE_RANK[b.role],
    );
}

export async function listActivity(limit = 200): Promise<ActivityEntry[]> {
  const data = await load();
  return data.activity.slice(0, limit).map((entry) => ({ ...entry }));
}

export async function getSeenNotifications(email: string): Promise<string[]> {
  const data = await load();
  const store = data.seenNotifications ?? {};
  return [...(store[normalizeEmail(email)] ?? [])];
}

export async function markNotificationsSeen(email: string, ids: string[]): Promise<void> {
  const key = normalizeEmail(email);
  const clean = ids.filter(
    (id): id is string =>
      typeof id === 'string' && id.length > 0 && id.length <= MAX_NOTIFICATION_ID_LENGTH,
  );
  if (!key || clean.length === 0) return;
  const unique = [...new Set(clean)].slice(-SEEN_NOTIFICATIONS_LIMIT);
  await mutate((data) => {
    const store = (data.seenNotifications ??= {});
    const current = store[key] ?? [];
    const merged = [...current.filter((id) => !unique.includes(id)), ...unique];
    store[key] = merged.slice(-SEEN_NOTIFICATIONS_LIMIT);
  });
}

export async function addUser(
  actor: Actor,
  input: { email: string; name?: string; role?: string },
): Promise<AccessUser> {
  const email = normalizeEmail(input.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new AccessError('Enter a valid email address.');
  }
  const domain = email.split('@')[1] ?? '';
  if (!GOOGLE_ALLOWED_DOMAINS.includes(domain)) {
    throw new AccessError(
      `Use a Calvin Workspace email (${GOOGLE_ALLOWED_DOMAINS.join(', ')}).`,
    );
  }

  const role: AccessRole = input.role === 'admin' ? 'admin' : 'standard';
  const name = (input.name ?? '').trim() || displayNameFor(email);
  const actorEmail = normalizeEmail(actor.email);

  return mutate((data) => {
    if (data.users.some((user) => user.email === email)) {
      throw new AccessError('That user already exists.', 409);
    }
    const record: AccessUser = {
      email,
      name,
      picture: null,
      role,
      created_at: nowIso(),
      added_by: actorEmail,
      approved_at: nowIso(),
      approved_by: actorEmail,
      last_login_at: null,
    };
    data.users.push(record);
    pushActivity(data, {
      actor_email: actorEmail,
      actor_name: actor.name?.trim() || actorEmail,
      action: 'user.added',
      target: email,
      detail: `Added as ${roleLabel(role)}`,
    });
    return withEffective(record);
  });
}

export async function setUserRole(
  actor: Actor,
  rawEmail: string,
  rawRole: string,
): Promise<AccessUser> {
  const email = normalizeEmail(rawEmail);
  const role: AccessRole | null =
    rawRole === 'admin' || rawRole === 'standard' || rawRole === 'pending' || rawRole === 'denied'
      ? rawRole
      : null;
  if (!role) throw new AccessError('Choose a valid role.');
  const actorEmail = normalizeEmail(actor.email);

  return mutate((data) => {
    const record = data.users.find((user) => user.email === email);
    if (!record) throw new AccessError('That user does not exist.', 404);
    if (email === actorEmail && role !== 'admin') {
      throw new AccessError('You cannot lower your own access.');
    }

    const previous = effectiveRole(record.email, record.role);
    if (previous === role) return withEffective(record);

    record.role = role;
    if (role === 'pending' || role === 'denied') {
      record.approved_at = null;
      record.approved_by = null;
    } else {
      record.approved_at = nowIso();
      record.approved_by = actorEmail;
    }

    const action =
      role === 'denied'
        ? 'user.denied'
        : previous === 'pending' && role !== 'pending'
          ? 'user.approved'
          : 'user.role_changed';
    pushActivity(data, {
      actor_email: actorEmail,
      actor_name: actor.name?.trim() || actorEmail,
      action,
      target: email,
      detail: `${roleLabel(previous)} → ${roleLabel(role)}`,
    });
    return withEffective(record);
  });
}

export { ownsAlias };
