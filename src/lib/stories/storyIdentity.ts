import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle } from '../../types/news.ts';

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
 * from the same media house count as one publisher.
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
