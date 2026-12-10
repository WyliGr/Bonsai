import type { APIRoute } from 'astro';
import { getProfile } from '../../../lib/db';
import { jsonResponse } from '../../../lib/http';
import { removeAvatarFile, saveAvatarFile, UploadError } from '../../../lib/uploads';

export const POST: APIRoute = async ({ request }) => {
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
    const result = await saveAvatarFile(file);
    const profile = getProfile();
    return jsonResponse(
      {
        profile,
        avatarUrl: `/uploads/${result.filename}`,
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

export const DELETE: APIRoute = async () => {
  try {
    await removeAvatarFile();
    return jsonResponse({ profile: getProfile() }, 200);
  } catch (error) {
    console.error('Avatar delete error:', error);
    return jsonResponse({ error: 'Failed to remove profile picture.' }, 500);
  }
};
