import type { APIRoute } from 'astro';
import { getProfile, updateProfile } from '../../../lib/db';
import { jsonResponse, readJsonBody } from '../../../lib/http';
import { validateProfileInput } from '../../../lib/validation';

export const GET: APIRoute = () => {
  return jsonResponse({ profile: getProfile() }, 200);
};

export const PUT: APIRoute = async ({ request }) => {
  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateProfileInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const profile = updateProfile(validated.data.name, validated.data.bio);
  return jsonResponse({ profile }, 200);
};
