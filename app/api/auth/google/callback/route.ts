import { createRemoteJWKSet, jwtVerify } from 'jose';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

import { getCurrentUser, exchangeGoogleIdToken } from '@/lib/api';
import {
  APP_ORIGIN,
  GOOGLE_ALLOWED_DOMAINS,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  googleSsoConfigured,
} from '@/lib/env';
import { sanitizeNext } from '@/lib/redirect';
import { startSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

function failure(reason: string) {
  return NextResponse.redirect(`${APP_ORIGIN}/login?error=${encodeURIComponent(reason)}`);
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

  let idToken: string;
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
    const domain = email.split('@')[1] ?? '';
    const hostedDomain = typeof payload.hd === 'string' ? payload.hd.toLowerCase() : '';

    if (!email) return failure('sso_no_email');
    if (payload.email_verified === false) return failure('sso_unverified');
    if (!GOOGLE_ALLOWED_DOMAINS.includes(domain) && !GOOGLE_ALLOWED_DOMAINS.includes(hostedDomain)) {
      return failure('sso_domain');
    }

    const apiToken = await exchangeGoogleIdToken(idToken);
    let profile = null;
    if (apiToken) {
      try {
        profile = await getCurrentUser(apiToken);
      } catch {
        profile = null;
      }
    }

    await startSession({
      sub: String(payload.sub ?? email),
      email,
      name: typeof payload.name === 'string' ? payload.name : email,
      provider: 'google',
      role: profile?.access_role ?? undefined,
      userId: profile?.id,
      apiToken: apiToken ?? undefined,
    });

    return NextResponse.redirect(`${APP_ORIGIN}${next || '/dashboard'}`);
  } catch {
    return failure('sso_invalid');
  }
}
