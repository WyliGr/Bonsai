import type { APIRoute } from 'astro';
import { createLink, listLinks } from '../../../lib/db';
import { enrichLink, jsonResponse, readJsonBody } from '../../../lib/http';
import { validateLinkInput } from '../../../lib/validation';

export const GET: APIRoute = () => {
  const links = listLinks().map(enrichLink);
  return jsonResponse({ links }, 200);
};

export const POST: APIRoute = async ({ request }) => {
  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateLinkInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const created = createLink(validated.data);
  return jsonResponse({ link: enrichLink(created) }, 201);
};
