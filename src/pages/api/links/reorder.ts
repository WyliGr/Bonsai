import type { APIRoute } from 'astro';
import { ReorderValidationError, reorderLinks } from '../../../lib/db';
import { enrichLink, jsonResponse, readJsonBody } from '../../../lib/http';
import { validateReorderInput } from '../../../lib/validation';

export const PUT: APIRoute = async ({ request }) => {
  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateReorderInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  try {
    const updated = reorderLinks(validated.data.orderedIds).map(enrichLink);
    return jsonResponse({ links: updated }, 200);
  } catch (error) {
    if (error instanceof ReorderValidationError) {
      return jsonResponse({ error: error.message }, 400);
    }
    console.error('Reorder error:', error);
    return jsonResponse({ error: 'Failed to reorder links.' }, 500);
  }
};
