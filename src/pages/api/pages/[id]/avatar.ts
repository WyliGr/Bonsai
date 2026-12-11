import type { APIRoute } from 'astro';
import { listPages } from '../../../../lib/db';
import { jsonResponse } from '../../../../lib/http';
import {
  removePageAvatarFile,
  savePageAvatarFile,
  UploadError,
} from '../../../../lib/uploads';
import { parsePositiveInt } from '../../../../lib/validation';

export const POST: APIRoute = async ({ params, request }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('multipart/form-data')) {
    return jsonResponse({ error: 'Expected multipart/form-data upload.' }, 400);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: 'Could not parse uploaded form data.' }, 400);
  }

  const file = formData.get('avatar');
  if (!(file instanceof File)) {
    return jsonResponse({ error: 'Missing avatar file field.' }, 400);
  }

  try {
    const result = await savePageAvatarFile(id, file);
    return jsonResponse(
      {
        page: result.page,
        avatarUrl: `/uploads/${result.filename}`,
        pages: listPages(),
      },
      200,
    );
  } catch (error) {
    if (error instanceof UploadError) {
      return jsonResponse({ error: error.message }, error.status);
    }
    console.error('Avatar upload error:', error);
    return jsonResponse({ error: 'Failed to save profile picture.' }, 500);
  }
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return jsonResponse({ error: 'Invalid page ID.' }, 400);
  }

  try {
    const page = await removePageAvatarFile(id);
    if (!page) {
      return jsonResponse({ error: 'Page not found.' }, 404);
    }
    return jsonResponse({ page, pages: listPages() }, 200);
  } catch (error) {
    console.error('Avatar delete error:', error);
    return jsonResponse({ error: 'Failed to remove profile picture.' }, 500);
  }
};
