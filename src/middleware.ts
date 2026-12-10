import { defineMiddleware } from 'astro:middleware';
import { SESSION_COOKIE_NAME, verifySessionToken } from './lib/auth';
import { getEnv } from './lib/env';
import { jsonResponse } from './lib/http';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isAllowedOrigin(originHeader: string, request: Request, requestUrl: URL): boolean {
  let originHost: string;
  try {
    originHost = new URL(originHeader).host;
  } catch {
    return false;
  }

  const allowedHosts = new Set<string>([requestUrl.host]);

  const hostHeader = request.headers.get('host')?.trim();
  if (hostHeader) {
    allowedHosts.add(hostHeader);
  }

  const forwardedHost = request.headers
    .get('x-forwarded-host')
    ?.split(',')[0]
    ?.trim();
  if (forwardedHost) {
    allowedHosts.add(forwardedHost);
  }

  const { publicSiteUrl } = getEnv();
  if (publicSiteUrl) {
    try {
      allowedHosts.add(new URL(publicSiteUrl).host);
    } catch {
      // Ignore invalid configured URL
    }
  }

  return allowedHosts.has(originHost);
}

export const onRequest = defineMiddleware(async (context, next) => {
  const token = context.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  context.locals.isAuthenticated = Boolean(session);
  context.locals.username = session?.u;

  if (MUTATING_METHODS.has(context.request.method.toUpperCase())) {
    const originHeader = context.request.headers.get('origin');
    if (originHeader && !isAllowedOrigin(originHeader, context.request, context.url)) {
      return jsonResponse({ error: 'Cross-origin request blocked.' }, 403);
    }
  }

  const { pathname } = context.url;

  if (
    (pathname === '/admin' || pathname.startsWith('/admin/')) &&
    pathname !== '/admin/login' &&
    !context.locals.isAuthenticated
  ) {
    return context.redirect('/admin/login', 302);
  }

  if (
    pathname.startsWith('/api/') &&
    pathname !== '/api/auth/login' &&
    pathname !== '/api/auth/logout' &&
    pathname !== '/api/health' &&
    !context.locals.isAuthenticated
  ) {
    return jsonResponse({ error: 'Unauthorized.' }, 401);
  }

  return next();
});
