/**
 * Environment configuration.
 *
 * Values are read lazily so that importing this module in the Edge runtime
 * (middleware) does not require the server-only variables to be present.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
}

/**
 * The apex domain sites are published under, e.g. "example.com".
 * In development this includes the port: "localhost:3000".
 */
export const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? 'localhost:3000';

/** Hostname serving the dashboard, e.g. "app.example.com". */
export const APP_HOST = process.env.APP_HOST ?? `app.${ROOT_DOMAIN}`;

/** http in development, https once behind Cloudflare. */
export const PROTOCOL = ROOT_DOMAIN.startsWith('localhost') ? 'http' : 'https';

export const APP_URL = `${PROTOCOL}://${APP_HOST}`;

/** Absolute public URL of a tenant site. */
export function siteUrl(slug: string): string {
  return `${PROTOCOL}://${slug}.${ROOT_DOMAIN}`;
}

export const CUSTOM_DOMAINS_ENABLED = process.env.CUSTOM_DOMAINS_ENABLED === 'true';

export const CUSTOM_DOMAIN_CNAME_TARGET =
  process.env.CUSTOM_DOMAIN_CNAME_TARGET ?? `cname.${ROOT_DOMAIN}`;

export const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY ?? '';
export const TURNSTILE_ENABLED = Boolean(
  process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY,
);

export const GOOGLE_AUTH_ENABLED = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
);

export const serverEnv = {
  get databaseUrl() {
    return required('DATABASE_URL', process.env.DATABASE_URL);
  },
  get redisUrl() {
    return process.env.REDIS_URL ?? 'redis://localhost:6379';
  },
  get authSecret() {
    return required('AUTH_SECRET', process.env.AUTH_SECRET);
  },
  get cronSecret() {
    return required('CRON_SECRET', process.env.CRON_SECRET);
  },
  get turnstileSecret() {
    return process.env.TURNSTILE_SECRET_KEY ?? '';
  },
  get cloudflareApiToken() {
    return process.env.CLOUDFLARE_API_TOKEN ?? '';
  },
  get cloudflareZoneId() {
    return process.env.CLOUDFLARE_ZONE_ID ?? '';
  },
  s3: {
    get endpoint() {
      return process.env.S3_ENDPOINT ?? 'http://localhost:9000';
    },
    get region() {
      return process.env.S3_REGION ?? 'us-east-1';
    },
    get bucket() {
      return process.env.S3_BUCKET ?? 'kantan-media';
    },
    get accessKeyId() {
      return required('S3_ACCESS_KEY_ID', process.env.S3_ACCESS_KEY_ID);
    },
    get secretAccessKey() {
      return required('S3_SECRET_ACCESS_KEY', process.env.S3_SECRET_ACCESS_KEY);
    },
    get publicUrl() {
      return process.env.S3_PUBLIC_URL ?? 'http://localhost:9000/kantan-media';
    },
  },
  email: {
    get host() {
      return process.env.EMAIL_SERVER_HOST ?? 'localhost';
    },
    get port() {
      return Number(process.env.EMAIL_SERVER_PORT ?? 1025);
    },
    get user() {
      return process.env.EMAIL_SERVER_USER ?? '';
    },
    get password() {
      return process.env.EMAIL_SERVER_PASSWORD ?? '';
    },
    get from() {
      return process.env.EMAIL_FROM ?? 'no-reply@localhost';
    },
  },
} as const;
