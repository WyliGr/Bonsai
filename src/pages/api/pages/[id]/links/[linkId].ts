import type { APIRoute } from 'astro';
import { deleteLink, listPages, updateLink } from '../../../../../lib/db';
import {
  enrichLink,
  jsonResponse,
  readJsonBody,
} from '../../../../../lib/http';
import { parsePositiveInt, validateLinkInput } from '../../../../../lib/validation';

export const PUT: APIRoute = async ({ params, request }) => {
  const pageId = parsePositiveInt(params.id);
  if (!pageId) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const linkId = parsePositiveInt(params.linkId);
  if (!linkId) {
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

  const updated = updateLink(linkId, validated.data, pageId);
  if (!updated) {
    return jsonResponse({ error: 'Link not found.' }, 404);
  }

  return jsonResponse({ link: enrichLink(updated) }, 200);
};

export const DELETE: APIRoute = ({ params }) => {
  const pageId = parsePositiveInt(params.id);
  if (!pageId) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const linkId = parsePositiveInt(params.linkId);
  if (!linkId) {
    return jsonResponse({ error: 'Invalid link ID.' }, 400);
  }

  const deleted = deleteLink(linkId, pageId);
  if (!deleted) {
    return jsonResponse({ error: 'Link not found.' }, 404);
  }

  return jsonResponse({ ok: true, id: linkId, pages: listPages() }, 200);
};
