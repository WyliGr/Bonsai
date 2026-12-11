import type { APIRoute } from 'astro';
import { createPage, DuplicateSlugError, listPages } from '../../../lib/db';
import { jsonResponse, readJsonBody } from '../../../lib/http';
import { validatePageInput } from '../../../lib/validation';

export const GET: APIRoute = () => {
  return jsonResponse({ pages: listPages() }, 200);
};

export const POST: APIRoute = async ({ request }) => {
  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validatePageInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  try {
    const page = createPage(validated.data);
    return jsonResponse(
      { page, links: [], pages: listPages() },
      201,
    );
  } catch (error) {
    if (error instanceof DuplicateSlugError) {
      return jsonResponse({ error: error.message }, 409);
    }
    console.error('Create page error:', error);
    return jsonResponse({ error: 'Failed to create page.' }, 500);
  }
};
