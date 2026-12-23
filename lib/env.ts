const read = (value: string | undefined) => (value ?? '').trim();

export const API_BASE_URL = read(process.env.API_BASE_URL) || 'https://api.calvin.ac.id';
export const API_CLIENT_ID = read(process.env.API_CLIENT_ID);
export const API_CLIENT_SECRET = read(process.env.API_CLIENT_SECRET);

export const APP_ORIGIN = read(process.env.APP_ORIGIN) || 'http://127.0.0.1:3000';

export const DATA_SOURCE = read(process.env.DATA_SOURCE) === 'api' ? 'api' : 'demo';
export const isDemoSource = DATA_SOURCE === 'demo';

export const GOOGLE_CLIENT_ID = read(process.env.GOOGLE_CLIENT_ID);
export const GOOGLE_CLIENT_SECRET = read(process.env.GOOGLE_CLIENT_SECRET);

export const GOOGLE_ALLOWED_DOMAINS = (
  read(process.env.GOOGLE_ALLOWED_DOMAINS) || 'calvin.ac.id'
)
  .split(',')
  .map((domain) => domain.trim().toLowerCase())
  .filter(Boolean);

// Local mock Google flow for trying SSO without OAuth credentials.
// Never active in production builds.
export const googleMock =
  read(process.env.GOOGLE_MOCK) === 'true' && process.env.NODE_ENV !== 'production';

// Comma-separated emails that always have the cit.to Admin role.
// Use this to bootstrap the first admin in api mode.
export const ADMIN_EMAILS = read(process.env.ADMIN_EMAILS)
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export const AUTH_SECRET =
  read(process.env.AUTH_SECRET) || 'cit-to-development-secret-do-not-use-in-production';

const configuredProviders = read(process.env.AUTH_PROVIDERS)
  .split(',')
  .map((provider) => provider.trim().toLowerCase())
  .filter(Boolean);

export const AUTH_PROVIDERS = configuredProviders.length
  ? configuredProviders
  : ['google', 'password', 'demo'];

export const providerEnabled = (provider: string) => AUTH_PROVIDERS.includes(provider);

export const googleSsoConfigured = Boolean((GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) || googleMock);
