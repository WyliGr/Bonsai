import crypto from 'node:crypto';
import type { AstroCookies } from 'astro';
import { getEnv, requireAuthEnv } from './env';
import type { SessionPayload } from './types';

export const SESSION_COOKIE_NAME = 'bonsai_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_FAILURES = 10;

interface FailureRecord {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __bonsaiLoginFailures?: Map<string, FailureRecord>;
};

function getFailureMap(): Map<string, FailureRecord> {
  if (!globalForRateLimit.__bonsaiLoginFailures) {
    globalForRateLimit.__bonsaiLoginFailures = new Map<string, FailureRecord>();
  }
  return globalForRateLimit.__bonsaiLoginFailures;
}

export function safeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyCredentials(username: string, password: string): boolean {
  const env = requireAuthEnv();
  const userMatch = safeCompare(username, env.adminUser);
  const passMatch = safeCompare(password, env.adminPassword);
  return userMatch && passMatch;
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(username: string): string {
  const env = requireAuthEnv();
  const payload: SessionPayload = {
    u: username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signature = signPayload(payloadB64, env.sessionSecret);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined,
): SessionPayload | null {
  if (!token) return null;

  const env = getEnv();
  if (!env.adminUser || !env.sessionSecret) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) {
    return null;
  }

  const expectedSig = signPayload(payloadB64, env.sessionSecret);
  if (!safeCompare(sig, expectedSig)) {
    return null;
  }

  try {
    const raw = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as Partial<SessionPayload>;
    if (
      typeof parsed.u !== 'string' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSeconds) {
      return null;
    }

    if (!safeCompare(parsed.u, env.adminUser)) {
      return null;
    }

    return { u: parsed.u, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === 'https') {
    return true;
  }
  return request.url.startsWith('https://');
}

export function setSessionCookie(
  cookies: AstroCookies,
  token: string,
  request: Request,
): void {
  cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
    secure: isHttpsRequest(request),
  });
}

export function clearSessionCookie(
  cookies: AstroCookies,
  request: Request,
): void {
  cookies.delete(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isHttpsRequest(request),
  });
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'local';
}

export function checkLoginRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const map = getFailureMap();
  const record = map.get(ip);
  if (!record) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  if (now >= record.resetAt) {
    map.delete(ip);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= RATE_LIMIT_MAX_FAILURES) {
    const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(ip: string): void {
  const map = getFailureMap();
  const now = Date.now();
  const existing = map.get(ip);
  if (!existing || now >= existing.resetAt) {
    map.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export function clearLoginFailures(ip: string): void {
  getFailureMap().delete(ip);
}
