import type { NewsArticle } from '../../types/news';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl';

const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'igshid',
  'si',
]);

const FIRST_URL_RE = /https?:\/\/[^\s<>"')]+/i;

export interface ParsedShareTarget {
  url: string;
  title?: string;
}

export function stripTrackingParams(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  for (const key of [...parsed.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower)) {
      parsed.searchParams.delete(key);
    }
  }
  return parsed.href;
}

function validateAndCleanUrl(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  if (!isSafeClientHttpUrl(trimmed)) return null;
  try {
    return stripTrackingParams(trimmed);
  } catch {
    return null;
  }
}

/**
 * Extracts and strictly validates a shared URL from Web Share Target query params
 * (`share_url`, `share_text`, `share_title`). Rejects unsafe schemes, credentials,
 * loopback, and private network hosts via `isSafeClientHttpUrl`.
 */
export function parseShareTargetParams(search: string): ParsedShareTarget | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const directUrl = validateAndCleanUrl(params.get('share_url'));
  const textMatch = params.get('share_text')?.match(FIRST_URL_RE)?.[0];
  const textUrl = validateAndCleanUrl(textMatch);
  const url = directUrl ?? textUrl;
  if (!url) return null;
  const rawTitle = params.get('share_title')?.trim().slice(0, 240);
  return rawTitle ? { url, title: rawTitle } : { url };
}

function shortHash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function createSharedReadingListArticle(
  shared: ParsedShareTarget,
  nowIso: string = new Date().toISOString(),
): NewsArticle {
  const parsed = new URL(shared.url);
  const host = parsed.hostname || 'opennews.local';
  const id = `shared-${shortHash(shared.url)}`;
  return {
    id,
    sourceId: `shared:${host}`,
    sourceName: host,
    sourceShortCode: host.replace(/^www\./, '').slice(0, 2).toUpperCase(),
    sourceColor: '#0284c7',
    title: shared.title?.trim() || shared.url,
    summary: '',
    paragraphs: [],
    link: shared.url,
    category: 'society',
    publishedAt: nowIso,
    readingTimeMin: 2,
    keywords: [],
  };
}
