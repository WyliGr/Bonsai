import type { APIRoute } from 'astro';
import {
  createLink,
  getPageById,
  listLinksByPage,
  listPages,
} from '../../../../../lib/db';
import {
  enrichLink,
  jsonResponse,
  readJsonBody,
} from '../../../../../lib/http';
import { parsePositiveInt, validateLinkInput } from '../../../../../lib/validation';

export const GET: APIRoute = ({ params }) => {
  const pageId = parsePositiveInt(params.id);
  if (!pageId) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  if (!getPageById(pageId)) {
    return jsonResponse({ error: 'Page not found.' }, 404);
  }

  const links = listLinksByPage(pageId).map(enrichLink);
  return jsonResponse({ links }, 200);
};

export const POST: APIRoute = async ({ params, request }) => {
  const pageId = parsePositiveInt(params.id);
  if (!pageId) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateLinkInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const created = createLink(pageId, validated.data);
  if (!created) {
    return jsonResponse({ error: 'Page not found.' }, 404);
  }

  return jsonResponse(
    { link: enrichLink(created), pages: listPages() },
    201,
  );
};
