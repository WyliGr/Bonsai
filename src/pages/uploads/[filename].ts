import type { APIRoute } from 'astro';
import { readAvatarFile } from '../../lib/uploads';

export const GET: APIRoute = async ({ params }) => {
  const filename = params.filename ?? '';
  const result = await readAvatarFile(filename);

  if (!result) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(new Uint8Array(result.data), {
    status: 200,
    headers: {
      'Content-Type': result.contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
