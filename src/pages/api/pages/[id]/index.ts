import type { APIRoute } from 'astro';
import {
  deletePage,
  DuplicateSlugError,
  getPageById,
  listLinksByPage,
  listPages,
  PageDeletionError,
  updatePage,
} from '../../../../lib/db';
import { enrichLink, jsonResponse, readJsonBody } from '../../../../lib/http';
import { deleteAvatarFileFromDisk } from '../../../../lib/uploads';
import { parsePositiveInt, validatePageInput } from '../../../../lib/validation';

export const GET: APIRoute = ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const page = getPageById(id);
  if (!page) {
    return jsonResponse({ error: 'Page not found.' }, 404);
  }

  const links = listLinksByPage(id).map(enrichLink);
  return jsonResponse({ page, links }, 200);
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validatePageInput(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  try {
    const page = updatePage(id, validated.data);
    if (!page) {
      return jsonResponse({ error: 'Page not found.' }, 404);
    }
    return jsonResponse({ page, pages: listPages() }, 200);
  } catch (error) {
    if (error instanceof DuplicateSlugError) {
      return jsonResponse({ error: error.message }, 409);
    }
    console.error('Update page error:', error);
    return jsonResponse({ error: 'Failed to update page.' }, 500);
  }
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  try {
    const result = deletePage(id);
    if (!result.deleted) {
      return jsonResponse({ error: 'Page not found.' }, 404);
    }

    if (result.avatarFilename) {
      await deleteAvatarFileFromDisk(result.avatarFilename);
    }

    return jsonResponse({ ok: true, id, pages: listPages() }, 200);
  } catch (error) {
    if (error instanceof PageDeletionError) {
      return jsonResponse({ error: error.message }, 400);
    }
    console.error('Delete page error:', error);
    return jsonResponse({ error: 'Failed to delete page.' }, 500);
  }
};
