import type { APIRoute } from 'astro';
import { jsonResponse } from '../../lib/http';
import { searchIcons } from '../../lib/icons';

export const GET: APIRoute = ({ url }) => {
  const query = url.searchParams.get('q') ?? '';
  const icons = searchIcons(query, 32);
  return jsonResponse({ icons }, 200);
};
