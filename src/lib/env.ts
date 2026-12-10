import path from 'node:path';

export interface AppEnv {
  adminUser: string;
  adminPassword: string;
  sessionSecret: string;
  publicSiteUrl: string;
  dataDir: string;
}

function normalizeSiteUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getEnv(): AppEnv {
  return {
    adminUser: process.env.ADMIN_USER?.trim() ?? '',
    adminPassword: process.env.ADMIN_PASSWORD ?? '',
    sessionSecret: process.env.SESSION_SECRET ?? '',
    publicSiteUrl: normalizeSiteUrl(process.env.PUBLIC_SITE_URL),
    dataDir: path.resolve(process.env.DATA_DIR?.trim() || './data'),
  };
}

export function isAuthConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.adminUser && env.adminPassword && env.sessionSecret);
}

export function requireAuthEnv(): AppEnv {
  const env = getEnv();
  const missing: string[] = [];
  if (!env.adminUser) missing.push('ADMIN_USER');
  if (!env.adminPassword) missing.push('ADMIN_PASSWORD');
  if (!env.sessionSecret) missing.push('SESSION_SECRET');
  if (missing.length > 0) {
    throw new Error(
      `Missing required authentication environment variable(s): ${missing.join(', ')}`,
    );
  }
  return env;
}

export function getPublicOrigin(requestUrl: URL, headers?: Headers): string {
  const env = getEnv();
  if (env.publicSiteUrl) {
    return env.publicSiteUrl;
  }

  if (headers) {
    const forwardedHost = headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const forwardedProto = headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const host = forwardedHost || headers.get('host')?.trim();
    if (host) {
      const proto =
        forwardedProto === 'http' || forwardedProto === 'https'
          ? forwardedProto
          : requestUrl.protocol.replace(':', '') || 'http';
      return `${proto}://${host}`;
    }
  }

  return requestUrl.origin;
}
