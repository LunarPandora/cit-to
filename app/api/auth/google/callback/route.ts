import { createRemoteJWKSet, jwtVerify } from 'jose';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

import { registerLogin } from '@/lib/access';
import {
  exchangeGoogleIdToken,
  exchangeGoogleMockIdentity,
  getCurrentUser,
} from '@/lib/api';
import {
  APP_ORIGIN,
  GOOGLE_ALLOWED_DOMAINS,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  googleMock,
  googleSsoConfigured,
  isDemoSource,
} from '@/lib/env';
import { sanitizeNext } from '@/lib/redirect';
import { startSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

type GoogleIdentity = {
  sub: string;
  email: string;
  name: string;
  picture: string;
  verified: boolean;
  hostedDomain: string;
};

function failure(reason: string) {
  return NextResponse.redirect(`${APP_ORIGIN}/login?error=${encodeURIComponent(reason)}`);
}

function displayName(email: string): string {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

export async function GET(request: Request) {
  if (!googleSsoConfigured) return failure('sso_not_configured');

  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const googleError = url.searchParams.get('error');

  const store = await cookies();
  const expectedState = store.get('cit_oauth_state')?.value;
  const verifier = store.get('cit_oauth_verifier')?.value;
  const next = sanitizeNext(store.get('cit_oauth_next')?.value);

  store.delete('cit_oauth_state');
  store.delete('cit_oauth_verifier');
  store.delete('cit_oauth_next');

  if (googleError) return failure('sso_cancelled');
  if (!code || !state || !expectedState || state !== expectedState || !verifier) {
    return failure('sso_state');
  }

  let identity: GoogleIdentity;
  let idToken = '';

  if (googleMock) {
    // Development-only path: the mock consent page sends code=mock:<email>.
    const email = code.startsWith('mock:') ? code.slice(5).trim().toLowerCase() : '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return failure('sso_invalid');
    identity = {
      sub: `mock-${email}`,
      email,
      name: displayName(email),
      picture: '',
      verified: true,
      hostedDomain: '',
    };
  } else {
    try {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          redirect_uri: `${APP_ORIGIN}/api/auth/google/callback`,
          grant_type: 'authorization_code',
          code_verifier: verifier,
        }),
        cache: 'no-store',
      });

      const body = (await tokenResponse.json().catch(() => null)) as
        | { id_token?: string }
        | null;

      if (!tokenResponse.ok || !body?.id_token) return failure('sso_exchange');
      idToken = body.id_token;
    } catch {
      return failure('sso_unreachable');
    }

    try {
      const { payload } = await jwtVerify(idToken, JWKS, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: GOOGLE_CLIENT_ID,
      });

      const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
      identity = {
        sub: String(payload.sub ?? email),
        email,
        name: typeof payload.name === 'string' ? payload.name : email,
        picture: typeof payload.picture === 'string' ? payload.picture : '',
        verified: payload.email_verified !== false,
        hostedDomain: typeof payload.hd === 'string' ? payload.hd.toLowerCase() : '',
      };
    } catch {
      return failure('sso_invalid');
    }
  }

  try {
    const email = identity.email;
    const domain = email.split('@')[1] ?? '';

    if (!email) return failure('sso_no_email');
    if (!identity.verified) return failure('sso_unverified');
    if (
      !GOOGLE_ALLOWED_DOMAINS.includes(domain) &&
      !GOOGLE_ALLOWED_DOMAINS.includes(identity.hostedDomain)
    ) {
      return failure('sso_domain');
    }

    let exchange = null;
    if (!googleMock) {
      exchange = await exchangeGoogleIdToken(idToken);
    } else if (!isDemoSource) {
      exchange = await exchangeGoogleMockIdentity(email);
    }

    const apiToken = exchange?.accessToken ?? null;
    if (!isDemoSource && !apiToken) return failure('sso_api');

    let profile = exchange?.user ?? null;
    if (apiToken && !profile) {
      try {
        profile = await getCurrentUser(apiToken);
      } catch {
        profile = null;
      }
    }

    const sessionUser = {
      sub: identity.sub,
      email,
      name: profile?.name || identity.name || email,
      picture: identity.picture || undefined,
      provider: 'google' as const,
      role: profile?.access_role ?? undefined,
      userId: profile?.id,
      apiToken: apiToken ?? undefined,
    };
    await registerLogin(sessionUser);
    await startSession(sessionUser);

    return NextResponse.redirect(`${APP_ORIGIN}${next || '/dashboard'}`);
  } catch {
    return failure('sso_invalid');
  }
}
