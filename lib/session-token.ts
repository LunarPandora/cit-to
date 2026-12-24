import { EncryptJWT, jwtDecrypt } from 'jose';

import { AUTH_SECRET } from './env';

export const SESSION_COOKIE = 'cit_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;
/** Non-secret marker that outlives the session cookie. It lets the app tell a
 *  dropped session cookie apart from a first visit. */
export const SESSION_HINT_COOKIE = 'cit_session_hint';
export const SESSION_HINT_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
/** Active sessions renew their one-hour API token after this much time. */
export const SESSION_RENEW_AFTER_SECONDS = 60 * 40;

export type AuthProvider = 'google' | 'password' | 'demo';

export type SessionUser = {
  sub: string;
  email: string;
  name: string;
  /** Google profile photo URL, when Google shares one. */
  picture?: string;
  provider: AuthProvider;
  role?: string;
  userId?: number;
  /** Legacy Passport access token. Absent for demo sessions and for Google
   *  sessions until the API accepts Google identities. */
  apiToken?: string;
  /** Issued-at time (seconds) of the session cookie. */
  iat?: number;
};

let cachedKey: Uint8Array | null = null;

async function sessionKey(): Promise<Uint8Array> {
  if (cachedKey) return cachedKey;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(AUTH_SECRET));
  cachedKey = new Uint8Array(digest);
  return cachedKey;
}

export async function sealSession(user: SessionUser): Promise<string> {
  return new EncryptJWT({
    email: user.email,
    name: user.name,
    picture: user.picture ?? null,
    provider: user.provider,
    role: user.role ?? null,
    userId: user.userId ?? null,
    apiToken: user.apiToken ?? null,
  })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setSubject(user.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .encrypt(await sessionKey());
}

export async function openSession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtDecrypt(token, await sessionKey());
    const provider = payload.provider;
    if (provider !== 'google' && provider !== 'password' && provider !== 'demo') return null;
    return {
      sub: payload.sub ?? '',
      email: typeof payload.email === 'string' ? payload.email : '',
      name: typeof payload.name === 'string' ? payload.name : '',
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
      provider,
      role: typeof payload.role === 'string' ? payload.role : undefined,
      userId: typeof payload.userId === 'number' ? payload.userId : undefined,
      apiToken: typeof payload.apiToken === 'string' ? payload.apiToken : undefined,
      iat: typeof payload.iat === 'number' ? payload.iat : undefined,
    };
  } catch {
    return null;
  }
}
