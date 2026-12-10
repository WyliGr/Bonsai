import type { APIRoute } from 'astro';
import { getLinkById, incrementLinkClicks } from '../../lib/db';
import { isSafeLinkUrl, parsePositiveInt } from '../../lib/validation';

function buildRedirectResponse(targetUrl: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: targetUrl,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export const GET: APIRoute = ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return new Response('Not found', { status: 404 });
  }

  const link = getLinkById(id);
  if (!link) {
    return new Response('Not found', { status: 404 });
  }

  if (!isSafeLinkUrl(link.url)) {
    return new Response('Unsafe redirect target', { status: 400 });
  }

  incrementLinkClicks(link.id);
  return buildRedirectResponse(link.url);
};

export const HEAD: APIRoute = ({ params }) => {
  const id = parsePositiveInt(params.id);
  if (!id) {
    return new Response(null, { status: 404 });
  }

  const link = getLinkById(id);
  if (!link) {
    return new Response(null, { status: 404 });
  }

  if (!isSafeLinkUrl(link.url)) {
    return new Response(null, { status: 400 });
  }

  return buildRedirectResponse(link.url);
};
