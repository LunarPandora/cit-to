import { API_BASE_URL, API_CLIENT_ID, API_CLIENT_SECRET } from './env';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type TokenBundle = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
};

export type ApiUser = {
  id: number;
  code?: string | null;
  name: string;
  email: string;
  access_role?: string | null;
  academic_role?: string | null;
  academic_major?: string | null;
};

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function errorMessage(body: Record<string, unknown> | null, fallback: string): string {
  if (body && typeof body.message === 'string' && body.message.trim()) return body.message;
  return fallback;
}

export async function passwordGrant(username: string, password: string): Promise<TokenBundle> {
  if (!API_CLIENT_ID || !API_CLIENT_SECRET) {
    throw new ApiError('API client credentials are not configured on the server.', 500);
  }

  const response = await fetch(`${API_BASE_URL}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'password',
      client_id: API_CLIENT_ID,
      client_secret: API_CLIENT_SECRET,
      username,
      password,
      scope: '',
    }),
    cache: 'no-store',
  });

  const body = await readJson(response);

  if (!response.ok || !body || typeof body.access_token !== 'string') {
    throw new ApiError(
      errorMessage(body, 'Those credentials were not accepted.'),
      response.status === 401 ? 401 : 400,
    );
  }

  return body as unknown as TokenBundle;
}

async function authorizedFetch(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<Response> {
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

  if (response.status === 401) {
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }

  return response;
}

export async function getCurrentUser(token: string): Promise<ApiUser> {
  const response = await authorizedFetch('/hr/user', token);
  const body = await readJson(response);
  if (!response.ok || !body) {
    throw new ApiError(errorMessage(body, 'Could not load your profile.'), response.status);
  }
  return body as unknown as ApiUser;
}

export async function requestPasswordReset(email: string): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/hr/user/password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email }),
    cache: 'no-store',
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw new ApiError(errorMessage(body, 'Could not request a password reset.'), response.status);
  }
  return typeof body?.message === 'string'
    ? body.message
    : 'If that email belongs to an account, a reset link is on its way.';
}

export async function changePassword(
  token: string,
  userId: number,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const response = await authorizedFetch(`/hr/users/${userId}/password`, token, {
    method: 'POST',
    body: JSON.stringify({ password: currentPassword, new_password: newPassword }),
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw new ApiError(errorMessage(body, 'Could not update your password.'), response.status);
  }
}

export async function logoutApi(token: string): Promise<void> {
  try {
    // Accepts both HR password tokens and cit.to Google tokens.
    await authorizedFetch('/cit/logout', token, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  } catch {
    // Best effort: the cookie is cleared regardless.
  }
}

export type GoogleExchangeResult = {
  accessToken: string;
  user: ApiUser | null;
};

async function exchangeGoogleIdentity(
  payload: Record<string, string>,
): Promise<GoogleExchangeResult | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/google/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = await readJson(response);
    if (!body || typeof body.access_token !== 'string') return null;

    const rawUser =
      body.user && typeof body.user === 'object' ? (body.user as Record<string, unknown>) : null;
    const user: ApiUser | null = rawUser
      ? {
          id: Number(rawUser.id ?? 0),
          name: typeof rawUser.name === 'string' ? rawUser.name : '',
          email: typeof rawUser.email === 'string' ? rawUser.email : '',
          access_role: typeof rawUser.access_role === 'string' ? rawUser.access_role : null,
        }
      : null;

    return { accessToken: body.access_token, user };
  } catch {
    return null;
  }
}

/** Exchanges a still-valid token for a fresh one-hour token. Null on failure. */
export async function refreshApiToken(token: string): Promise<string | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/cit/token/refresh`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const body = (await response.json().catch(() => null)) as { access_token?: unknown } | null;
    return typeof body?.access_token === 'string' && body.access_token ? body.access_token : null;
  } catch {
    return null;
  }
}

/** Exchanges a verified Google ID token for a cit.to API token. */
export async function exchangeGoogleIdToken(idToken: string): Promise<GoogleExchangeResult | null> {
  return exchangeGoogleIdentity({ id_token: idToken });
}

/** Development only: the API accepts mock_email only when its own GOOGLE_MOCK is on. */
export async function exchangeGoogleMockIdentity(
  email: string,
): Promise<GoogleExchangeResult | null> {
  return exchangeGoogleIdentity({ mock_email: email });
}
