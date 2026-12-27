import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle } from '../../types/news.ts';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy.ts';

const PUBLISHER_MAP: Record<string, string> = {
  tagesschau: 'ard',
  'tagesschau-youtube': 'ard',
  'tagesschau-100s': 'ard',
  'tagesschau-20-video': 'ard',
  'tagesschau-20-audio': 'ard',
  'tagesthemen-video': 'ard',
  'tagesthemen-audio': 'ard',
  'tagesschau-100s-audio': 'ard',
  'sportschau-rss': 'ard',
  'sportschau-clips': 'ard',
  'weltspiegel-clips': 'ard',
  deutschlandfunk: 'deutschlandradio',
  'dlf-kultur': 'deutschlandradio',
  'dlf-nachrichten-audio': 'deutschlandradio',
  zdfheute: 'zdf',
  'zdfheute-clips': 'zdf',
  'zdfbesseresser-clips': 'zdf',
  spiegel: 'spiegel',
  'spiegel-yt': 'spiegel',
  br24: 'br',
  'br24-clips': 'br',
  bbc: 'bbc',
  'bbc-yt': 'bbc',
  'bbc-sport': 'bbc',
  'bbc-mundo': 'bbc',
  'bbc-brasil': 'bbc',
  'bbc-br-yt': 'bbc',
  dw: 'dw',
  'dw-en': 'dw',
  'dw-es': 'dw',
  'dw-es-yt': 'dw',
  'dw-brasil': 'dw',
  france24: 'france24',
  'france24-en': 'france24',
  'france24-fr': 'france24',
  'france24-fr-yt': 'france24',
  'france24-es': 'france24',
};

const PUBLISHER_PREFIX_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(?:tagesschau|sportschau|tagesthemen|ard)[-_]/i, 'ard'],
  [/^(?:deutschlandfunk|dlf)[-_]/i, 'deutschlandradio'],
  [/^zdf/i, 'zdf'],
  [/^bbc[-_]/i, 'bbc'],
  [/^dw[-_]/i, 'dw'],
  [/^france24[-_]/i, 'france24'],
  [/^spiegel[-_]/i, 'spiegel'],
  [/^guardian[-_]/i, 'guardian'],
  [/^euronews[-_]/i, 'euronews'],
];

const STORY_HASH_PREFIX = '#story-';

/**
 * Normalizes a report's source to a publisher-level key so multiple feeds
 * from the same media house (e.g. Tagesschau + Sportschau, DLF + DLF Kultur)
 * count as one publisher.
 */
export function resolvePublisherKey(article: Pick<NewsArticle, 'sourceId' | 'link'>): string {
  const sourceId = article.sourceId.trim().toLowerCase();
  const mapped = PUBLISHER_MAP[sourceId];
  if (mapped) return mapped;

  for (const [pattern, key] of PUBLISHER_PREFIX_RULES) {
    if (pattern.test(sourceId)) return key;
  }

  if (article.link) {
    try {
      const host = new URL(article.link).hostname.toLowerCase().replace(/^(?:www|m|amp|rss)\./, '');
      const parts = host.split('.').filter(Boolean);
      if (parts.length >= 2) {
        return parts.slice(-2).join('.');
      }
    } catch {
      // Fall back to sourceId below
    }
  }

  return sourceId || 'unknown';
}

export function countDistinctPublishers(reports: readonly Pick<NewsArticle, 'sourceId' | 'link'>[]): number {
  const keys = new Set<string>();
  for (const report of reports) {
    keys.add(resolvePublisherKey(report));
  }
  return keys.size;
}

function normalizeTitleTokens(title: string): { normalized: string; tokens: Set<string> } {
  const cleaned = title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\((?:s|z|f|sz|w|hb|bild)\+\)/gi, ' ')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = new Set(cleaned.split(' ').filter(tok => tok.length >= 2));
  return { normalized: cleaned, tokens };
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  return intersection / (a.size + b.size - intersection);
}

/**
 * Flags reports across different outlets whose headlines are identical or
 * nearly identical (Jaccard similarity >= 0.90), typical for agency/wire copy.
 * Returns a map from article ID to shared duplicate group ID.
 */
export function detectWireDuplicates(reports: readonly NewsArticle[]): Map<string, string> {
  const parsed = reports.map(report => ({
    report,
    ...normalizeTitleTokens(report.title),
  }));
  const groupById = new Map<string, string>();
  let nextGroup = 1;

  for (let i = 0; i < parsed.length; i += 1) {
    const a = parsed[i];
    if (!a.normalized) continue;
    for (let j = i + 1; j < parsed.length; j += 1) {
      const b = parsed[j];
      if (!b.normalized) continue;
      if (resolvePublisherKey(a.report) === resolvePublisherKey(b.report)) continue;
      const isSame =
        a.normalized === b.normalized
        || (a.tokens.size >= 4 && b.tokens.size >= 4 && jaccardSimilarity(a.tokens, b.tokens) >= 0.9);
      if (!isSame) continue;

      const existing = groupById.get(a.report.id) ?? groupById.get(b.report.id);
      const groupId = existing ?? `wire-${nextGroup++}`;
      groupById.set(a.report.id, groupId);
      groupById.set(b.report.id, groupId);
    }
  }

  return groupById;
}

export function deriveStoryId(story: HomeStory): string {
  if (story.lead.poolStoryId) return story.lead.poolStoryId;
  const raw = story.lead.id || story.lead.link || story.lead.title;
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `local-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function storyHashFor(storyId: string): string {
  return `${STORY_HASH_PREFIX}${encodeURIComponent(storyId)}`;
}

export function parseStoryHash(hash: string): string | null {
  if (!hash || !hash.startsWith(STORY_HASH_PREFIX)) return null;
  const value = hash.slice(STORY_HASH_PREFIX.length).trim();
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export interface StoryReportItem {
  article: NewsArticle;
  publisherKey: string;
  paywalled: boolean;
  sameTextGroup?: string;
}

export interface StoryDetailViewModel {
  storyId: string;
  lead: NewsArticle;
  publisherCount: number;
  reportCount: number;
  freeCount: number;
  paywalledCount: number;
  reports: StoryReportItem[];
  timeline: StoryReportItem[];
}

export function buildStoryDetailViewModel(story: HomeStory): StoryDetailViewModel {
  const duplicateGroups = detectWireDuplicates(story.reports);
  const items: StoryReportItem[] = story.reports.map(article => ({
    article,
    publisherKey: resolvePublisherKey(article),
    paywalled: Boolean(article.isPaywalled ?? isLikelyPaywalledArticle(article)),
    sameTextGroup: duplicateGroups.get(article.id),
  }));

  const freeCount = items.filter(item => !item.paywalled).length;
  const paywalledCount = items.length - freeCount;

  // Reading order: free-to-read first, then newest first within each group
  const reports = [...items].sort((a, b) => {
    if (a.paywalled !== b.paywalled) return a.paywalled ? 1 : -1;
    return (Date.parse(b.article.publishedAt) || 0) - (Date.parse(a.article.publishedAt) || 0);
  });

  // Timeline order: oldest first so the evolution of the story reads top-to-bottom
  const timeline = [...items].sort(
    (a, b) => (Date.parse(a.article.publishedAt) || 0) - (Date.parse(b.article.publishedAt) || 0),
  );

  return {
    storyId: deriveStoryId(story),
    lead: story.lead,
    publisherCount: countDistinctPublishers(story.reports),
    reportCount: items.length,
    freeCount,
    paywalledCount,
    reports,
    timeline,
  };
}
