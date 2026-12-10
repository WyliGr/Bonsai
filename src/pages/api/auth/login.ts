import type { APIRoute } from 'astro';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getClientIp,
  recordLoginFailure,
  setSessionCookie,
  verifyCredentials,
} from '../../../lib/auth';
import { getEnv, isAuthConfigured } from '../../../lib/env';
import { jsonResponse } from '../../../lib/http';

async function extractCredentials(
  request: Request,
): Promise<{ username: string; password: string; wantsJson: boolean } | null> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  const accept = request.headers.get('accept')?.toLowerCase() ?? '';
  const wantsJson =
    contentType.includes('application/json') || accept.includes('application/json');

  if (contentType.includes('application/json')) {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      if (
        !body ||
        typeof body !== 'object' ||
        typeof body.username !== 'string' ||
        typeof body.password !== 'string'
      ) {
        return null;
      }
      return {
        username: body.username.trim(),
        password: body.password,
        wantsJson: true,
      };
    } catch {
      return null;
    }
  }

  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    try {
      const formData = await request.formData();
      const username = formData.get('username');
      const password = formData.get('password');
      if (typeof username !== 'string' || typeof password !== 'string') {
        return null;
      }
      return {
        username: username.trim(),
        password,
        wantsJson,
      };
    } catch {
      return null;
    }
  }

  return null;
}

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!isAuthConfigured()) {
    return jsonResponse(
      {
        error:
          'Server authentication is not configured. Set ADMIN_USER, ADMIN_PASSWORD, and SESSION_SECRET.',
      },
      500,
    );
  }

  const clientIp = getClientIp(request);
  const limit = checkLoginRateLimit(clientIp);
  if (!limit.allowed) {
    return jsonResponse(
      { error: 'Too many failed login attempts. Please try again later.' },
      429,
      { 'Retry-After': String(limit.retryAfterSeconds) },
    );
  }

  const creds = await extractCredentials(request);
  if (!creds || !creds.username || !creds.password) {
    return jsonResponse({ error: 'Username and password are required.' }, 400);
  }

  if (!verifyCredentials(creds.username, creds.password)) {
    recordLoginFailure(clientIp);
    return jsonResponse({ error: 'Invalid username or password.' }, 401);
  }

  clearLoginFailures(clientIp);
  const { adminUser } = getEnv();
  const token = createSessionToken(adminUser);
  setSessionCookie(cookies, token, request);

  if (creds.wantsJson) {
    return jsonResponse({ ok: true, redirectTo: '/admin' }, 200);
  }

  return redirect('/admin', 302);
};
