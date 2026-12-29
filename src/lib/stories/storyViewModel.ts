import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle } from '../../types/news.ts';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy.ts';
import { pickMostNeutralReport } from './honestHeadline.ts';
import {
  countDistinctPublishers,
  deriveStoryId,
  parseStoryHash,
  resolvePublisherKey,
  storyHashFor,
} from './storyIdentity.ts';

export {
  countDistinctPublishers,
  deriveStoryId,
  parseStoryHash,
  resolvePublisherKey,
  storyHashFor,
};

function normalizeTitleTokens(title: string): { normalized: string; tokens: Set<string> } {
  const cleaned = title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/^(?:\s*(?:\+{2,}\s*(?:eil|eilmeldung|update|liveticker|liveblog)\s*\+{2,}|(?:im\s+)?(?:liveticker|liveblog|eilmeldung|eil|update|dpa|apa|sda|keystone[-\s]?sda|afp|reuters)\s*:|\((?:s|z|f|sz|w|hb|bild)\+\))\s*)+/gi, ' ')
    .replace(/\s*(?:\((?:dpa|apa|sda|keystone[-\s]?sda|afp|reuters)\)|\+{2,}\s*(?:eil|update)\s*\+{2,})\s*$/gi, ' ')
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

  const neutralLead = pickMostNeutralReport(story.reports);

  return {
    storyId: deriveStoryId(story),
    lead: neutralLead,
    publisherCount: countDistinctPublishers(story.reports),
    reportCount: items.length,
    freeCount,
    paywalledCount,
    reports,
    timeline,
  };
}
