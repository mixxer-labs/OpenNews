import type { AppLanguage, NewsCategoryId } from '../../types/news.ts';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl.ts';

export interface PoolReport {
  sourceId: string;
  title: string;
  url: string;
  publishedAt: string;
  paywalled: boolean;
}

export interface PoolStory {
  id: string;
  firstSeenAt: string;
  updatedAt: string;
  category: NewsCategoryId;
  languages: AppLanguage[];
  regions: string[];
  reports: PoolReport[];
}

export interface StoryPool {
  version: 1;
  generatedAt: string;
  stories: PoolStory[];
}

const VALID_LANGUAGES = new Set<string>(['de', 'en', 'fr', 'es', 'it', 'pt']);
const VALID_CATEGORIES = new Set<string>([
  'all',
  'for-you',
  'politics',
  'economy',
  'technology',
  'science',
  'europe',
  'society',
  'culture',
  'sport',
]);

const POOL_KEYS = new Set(['version', 'generatedAt', 'stories']);
const STORY_KEYS = new Set(['id', 'firstSeenAt', 'updatedAt', 'category', 'languages', 'regions', 'reports']);
const REPORT_KEYS = new Set(['sourceId', 'title', 'url', 'publishedAt', 'paywalled']);

function hasOnlyKeys(obj: Record<string, unknown>, allowed: Set<string>): boolean {
  const keys = Object.keys(obj);
  return keys.length === allowed.size && keys.every(k => allowed.has(k));
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 10 && Number.isFinite(Date.parse(value));
}

function isNonEmptyString(value: unknown, maxLength = 400): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

function isValidReport(input: unknown): input is PoolReport {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const obj = input as Record<string, unknown>;
  if (!hasOnlyKeys(obj, REPORT_KEYS)) return false;
  return (
    isNonEmptyString(obj.sourceId, 100)
    && isNonEmptyString(obj.title, 500)
    && typeof obj.url === 'string'
    && obj.url.length <= 2000
    && isSafeClientHttpUrl(obj.url)
    && isIsoDate(obj.publishedAt)
    && typeof obj.paywalled === 'boolean'
  );
}

function isValidStory(input: unknown): input is PoolStory {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const obj = input as Record<string, unknown>;
  if (!hasOnlyKeys(obj, STORY_KEYS)) return false;
  if (
    !isNonEmptyString(obj.id, 120)
    || !isIsoDate(obj.firstSeenAt)
    || !isIsoDate(obj.updatedAt)
    || typeof obj.category !== 'string'
    || !VALID_CATEGORIES.has(obj.category)
    || !Array.isArray(obj.languages)
    || obj.languages.length === 0
    || !obj.languages.every(lang => typeof lang === 'string' && VALID_LANGUAGES.has(lang))
    || !Array.isArray(obj.regions)
    || !obj.regions.every(region => isNonEmptyString(region, 16))
    || !Array.isArray(obj.reports)
    || obj.reports.length === 0
    || !obj.reports.every(isValidReport)
  ) {
    return false;
  }
  return true;
}

/**
 * Strictly validates a StoryPool v1 object. Rejects unknown versions,
 * non-HTTP(S) URLs, invalid timestamps, and any unexpected fields
 * (such as teasers, images, article bodies, or AI-generated text).
 */
export function parseStoryPool(input: unknown): StoryPool | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const obj = input as Record<string, unknown>;
  if (!hasOnlyKeys(obj, POOL_KEYS)) return null;
  if (obj.version !== 1 || !isIsoDate(obj.generatedAt) || !Array.isArray(obj.stories)) {
    return null;
  }
  if (!obj.stories.every(isValidStory)) return null;
  return input as StoryPool;
}

/** Normalizes a report URL for stable cross-run story ID matching. */
export function normalizePoolUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    for (const param of [...parsed.searchParams.keys()]) {
      if (/^(?:utm_|fbclid$|gclid$|mc_|ref$|s$|wt_)/i.test(param)) {
        parsed.searchParams.delete(param);
      }
    }
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/$/, '');
  }
}
