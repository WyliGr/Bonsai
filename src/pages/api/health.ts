import type { APIRoute } from 'astro';
import { getDefaultPage } from '../../lib/db';
import { jsonResponse } from '../../lib/http';

export const GET: APIRoute = () => {
  try {
    getDefaultPage();
    return jsonResponse({ ok: true }, 200);
  } catch (error) {
    console.error('Healthcheck error:', error);
    return jsonResponse({ ok: false, error: 'Database unavailable.' }, 500);
  }
};
