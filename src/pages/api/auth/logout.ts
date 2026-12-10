import type { APIRoute } from 'astro';
import { clearSessionCookie } from '../../../lib/auth';
import { jsonResponse } from '../../../lib/http';

export const POST: APIRoute = ({ request, cookies }) => {
  clearSessionCookie(cookies, request);
  return jsonResponse({ ok: true }, 200);
};
