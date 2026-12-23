export type AccessRole = 'admin' | 'standard' | 'pending' | 'denied';

export type AccessUser = {
  email: string;
  name: string;
  /** Google profile photo URL, or null when Google did not share one. */
  picture: string | null;
  role: AccessRole;
  created_at: string;
  added_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
  last_login_at: string | null;
};

export type ActivityEntry = {
  id: number;
  at: string;
  actor_email: string;
  actor_name: string;
  action: string;
  target: string;
  detail: string | null;
};

export const ROLE_LABEL: Record<AccessRole, string> = {
  admin: 'Admin',
  standard: 'Standard user',
  pending: 'Pending approval',
  denied: 'Denied',
};

/** Only https Google profile photo URLs are kept. Anything else becomes null. */
export function sanitizePicture(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > 500) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (host !== 'googleusercontent.com' && !host.endsWith('.googleusercontent.com')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function roleLabel(role: AccessRole): string {
  return ROLE_LABEL[role] ?? role;
}

export function isApproved(role: AccessRole): boolean {
  return role === 'admin' || role === 'standard';
}

/**
 * A standard user may only remove links they added. Legacy rows store a
 * display name, newer rows store the creator's email, so match both.
 */
export function ownsAlias(
  alias: { created_by?: string | null },
  actor: { email: string; name?: string },
): boolean {
  const owner = (alias.created_by ?? '').trim().toLowerCase();
  if (!owner) return false;
  const email = actor.email.trim().toLowerCase();
  const name = (actor.name ?? '').trim().toLowerCase();
  return owner === email || (Boolean(name) && owner === name);
}

const ACTIVITY_LABEL: Record<string, string> = {
  'user.login': 'Signed in',
  'user.registered': 'New account',
  'user.added': 'User added',
  'user.approved': 'User approved',
  'user.denied': 'User denied',
  'user.role_changed': 'Role changed',
  'link.created': 'Link created',
  'link.updated': 'Link updated',
  'link.deleted': 'Link deleted',
  'export.csv': 'CSV exported',
  'qr.zip': 'QR codes downloaded',
  'qr.style_updated': 'QR style updated',
};

export function activityLabel(action: string): string {
  return ACTIVITY_LABEL[action] ?? action;
}
