import type { APIRoute } from 'astro';
import { deleteLink, updateLink } from '../../../lib/db';
import { enrichLink, jsonResponse, readJsonBody } from '../../../lib/http';
import { parsePositiveInt, validateLinkInput } from '../../../lib/validation';

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid link ID.' }, 400);
  }

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateLinkInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const updated = updateLink(id, validated.data);
  if (!updated) {
    return jsonResponse({ error: 'Link not found.' }, 404);
  }

  return jsonResponse({ link: enrichLink(updated) }, 200);
};

export const DELETE: APIRoute = ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid link ID.' }, 400);
  }

  const deleted = deleteLink(id);
  if (!deleted) {
    return jsonResponse({ error: 'Link not found.' }, 404);
  }

  return jsonResponse({ ok: true, id }, 200);
};
