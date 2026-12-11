import { isValidIconName, normalizeIconName } from './icons';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'go',
  'uploads',
  'assets',
  'static',
  'public',
  '404',
  '500',
]);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isSafeLinkUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return SAFE_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function normalizeSlug(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateSlug(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Slug is required.' };
  }

  const slug = normalizeSlug(raw);
  if (slug.length < 1 || slug.length > 50) {
    return { ok: false, error: 'Slug must be between 1 and 50 characters.' };
  }

  if (!SLUG_RE.test(slug)) {
    return {
      ok: false,
      error:
        'Slug may only contain lowercase letters, numbers, and single hyphens.',
    };
  }

  if (RESERVED_SLUGS.has(slug)) {
    return { ok: false, error: `The slug "${slug}" is reserved.` };
  }

  return { ok: true, data: slug };
}

export function validatePageInput(
  body: unknown,
): ValidationResult<{ slug: string; name: string; bio: string }> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const raw = body as Record<string, unknown>;
  const slugResult = validateSlug(raw.slug);
  if (!slugResult.ok) {
    return slugResult;
  }

  if (typeof raw.name !== 'string') {
    return { ok: false, error: 'Name is required.' };
  }

  const name = raw.name.trim();
  if (name.length < 1 || name.length > 80) {
    return { ok: false, error: 'Name must be between 1 and 80 characters.' };
  }

  if (raw.bio !== undefined && typeof raw.bio !== 'string') {
    return { ok: false, error: 'Bio must be a string.' };
  }

  const bio = (typeof raw.bio === 'string' ? raw.bio : '').trim();
  if (bio.length > 300) {
    return { ok: false, error: 'Bio must be 300 characters or fewer.' };
  }

  return { ok: true, data: { slug: slugResult.data, name, bio } };
}

export function validateLinkInput(
  body: unknown,
): ValidationResult<{ title: string; url: string; icon: string }> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const raw = body as Record<string, unknown>;
  if (typeof raw.title !== 'string') {
    return { ok: false, error: 'Link title is required.' };
  }
  const title = raw.title.trim();
  if (title.length < 1 || title.length > 120) {
    return { ok: false, error: 'Title must be between 1 and 120 characters.' };
  }

  if (typeof raw.url !== 'string') {
    return { ok: false, error: 'Link URL is required.' };
  }
  const url = raw.url.trim();
  if (url.length < 1 || url.length > 2048 || !isSafeLinkUrl(url)) {
    return {
      ok: false,
      error: 'URL must be a valid http://, https://, or mailto: address.',
    };
  }

  const rawIcon = typeof raw.icon === 'string' && raw.icon.trim() ? raw.icon : 'link';
  const icon = normalizeIconName(rawIcon);
  if (!isValidIconName(icon)) {
    return { ok: false, error: `Unknown Lucide icon: "${rawIcon.trim()}".` };
  }

  return { ok: true, data: { title, url, icon } };
}

export function validateReorderInput(
  body: unknown,
): ValidationResult<{ orderedIds: number[] }> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const raw = body as Record<string, unknown>;
  if (!Array.isArray(raw.orderedIds) || raw.orderedIds.length === 0) {
    return { ok: false, error: 'orderedIds must be a non-empty array.' };
  }

  const seen = new Set<number>();
  const orderedIds: number[] = [];
  for (const item of raw.orderedIds) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item <= 0) {
      return { ok: false, error: 'orderedIds must contain positive integers.' };
    }
    if (seen.has(item)) {
      return { ok: false, error: 'orderedIds must not contain duplicates.' };
    }
    seen.add(item);
    orderedIds.push(item);
  }

  return { ok: true, data: { orderedIds } };
}

export function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
