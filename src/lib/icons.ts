import { icons } from 'lucide';
import type { IconSummary } from './types';

type SvgAttrs = Record<string, string | number | undefined>;
type LucideIconNode = readonly (readonly [string, SvgAttrs])[];

function toKebabCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])([0-9])/g, '$1-$2')
    .toLowerCase();
}

const ICON_MAP = new Map<string, LucideIconNode>();
for (const [key, node] of Object.entries(icons)) {
  ICON_MAP.set(toKebabCase(key), node as LucideIconNode);
}

const ALL_ICON_NAMES = Array.from(ICON_MAP.keys()).sort();

export const CURATED_ICON_NAMES: readonly string[] = [
  'globe',
  'link',
  'external-link',
  'mail',
  'at-sign',
  'message-circle',
  'send',
  'phone',
  'code',
  'terminal',
  'laptop',
  'cpu',
  'database',
  'git-branch',
  'book-open',
  'file-text',
  'newspaper',
  'pen-tool',
  'palette',
  'sparkles',
  'camera',
  'image',
  'video',
  'film',
  'tv',
  'music',
  'headphones',
  'mic',
  'podcast',
  'radio',
  'play',
  'gamepad-2',
  'briefcase',
  'building-2',
  'shopping-bag',
  'store',
  'credit-card',
  'coffee',
  'gift',
  'heart',
  'star',
  'zap',
  'rocket',
  'compass',
  'map-pin',
  'calendar',
  'download',
  'rss',
];

function escapeAttr(value: string | number): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

const SAFE_SVG_TAG_RE = /^[a-z][a-z0-9-]*$/i;
const SAFE_SVG_ATTR_RE = /^[a-z][a-z0-9-]*$/i;

export function normalizeIconName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'link';
  if (/^[a-z0-9-]+$/.test(trimmed)) {
    return trimmed;
  }
  return toKebabCase(trimmed);
}

export function isValidIconName(name: string): boolean {
  return ICON_MAP.has(normalizeIconName(name));
}

export function renderIconSvg(
  name: string,
  options: { size?: number; strokeWidth?: number; className?: string } = {},
): string {
  const normalized = normalizeIconName(name);
  const node = ICON_MAP.get(normalized) ?? ICON_MAP.get('link') ?? [];
  const size = options.size ?? 18;
  const strokeWidth = options.strokeWidth ?? 1.75;
  const classAttr = options.className
    ? ` class="${escapeAttr(options.className)}"`
    : '';

  const children = node
    .map(([tag, attrs]) => {
      if (!SAFE_SVG_TAG_RE.test(tag)) return '';
      const attrString = Object.entries(attrs)
        .filter(
          ([attrKey, attrVal]) =>
            attrVal !== undefined && SAFE_SVG_ATTR_RE.test(attrKey),
        )
        .map(([attrKey, attrVal]) => `${attrKey}="${escapeAttr(attrVal as string | number)}"`)
        .join(' ');
      return attrString ? `<${tag} ${attrString} />` : `<${tag} />`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${classAttr}>${children}</svg>`;
}

export function getCuratedIcons(): IconSummary[] {
  return CURATED_ICON_NAMES.filter((name) => ICON_MAP.has(name)).map((name) => ({
    name,
    svg: renderIconSvg(name, { size: 18 }),
  }));
}

export function searchIcons(query: string, limit = 32): IconSummary[] {
  const q = normalizeIconName(query);
  if (!query.trim()) {
    return getCuratedIcons().slice(0, limit);
  }

  const prefixMatches: string[] = [];
  const substringMatches: string[] = [];

  for (const name of ALL_ICON_NAMES) {
    if (name.startsWith(q)) {
      prefixMatches.push(name);
    } else if (name.includes(q)) {
      substringMatches.push(name);
    }
  }

  return [...prefixMatches, ...substringMatches]
    .slice(0, limit)
    .map((name) => ({
      name,
      svg: renderIconSvg(name, { size: 18 }),
    }));
}
