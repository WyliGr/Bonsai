import type { APIRoute } from 'astro';
import { listPages, setDefaultPage } from '../../../../lib/db';
import { jsonResponse } from '../../../../lib/http';
import { parsePositiveInt } from '../../../../lib/validation';

export const POST: APIRoute = ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const page = setDefaultPage(id);
  if (!page) {
    return jsonResponse({ error: 'Page not found.' }, 404);
  }

  return jsonResponse({ page, pages: listPages() }, 200);
};
