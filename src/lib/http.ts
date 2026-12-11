import { renderIconSvg } from './icons';
import type { LinkItem, LinkWithIcon } from './types';

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Invalid JSON request body.' }, 400),
    };
  }
}

export function enrichLink(link: LinkItem): LinkWithIcon {
  return {
    ...link,
    iconSvg: renderIconSvg(link.icon, { size: 16 }),
  };
}
