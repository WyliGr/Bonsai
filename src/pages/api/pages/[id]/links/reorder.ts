import type { APIRoute } from 'astro';
import { ReorderValidationError, reorderLinks } from '../../../../../lib/db';
import {
  enrichLink,
  jsonResponse,
  readJsonBody,
} from '../../../../../lib/http';
import {
  parsePositiveInt,
  validateReorderInput,
} from '../../../../../lib/validation';

export const PUT: APIRoute = async ({ params, request }) => {
  const pageId = parsePositiveInt(params.id);
  if (!pageId) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateReorderInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  try {
    const updated = reorderLinks(pageId, validated.data.orderedIds);
    if (!updated) {
      return jsonResponse({ error: 'Page not found.' }, 404);
    }
    return jsonResponse({ links: updated.map(enrichLink) }, 200);
  } catch (error) {
    if (error instanceof ReorderValidationError) {
      return jsonResponse({ error: error.message }, 400);
    }
    console.error('Reorder error:', error);
    return jsonResponse({ error: 'Failed to reorder links.' }, 500);
  }
};
