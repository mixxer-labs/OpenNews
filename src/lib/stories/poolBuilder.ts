import type { AppLanguage, NewsArticle, NewsSource } from '../../types/news.ts';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl.ts';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy.ts';
import { clusterStories } from '../search/storyClusters.ts';
import { normalizePoolUrl, type PoolReport, type PoolStory, type StoryPool } from './poolSchema.ts';

export const POOL_MAX_AGE_MS = 48 * 60 * 60_000;
export const MAX_POOL_GZIP_BYTES = 280 * 1024;
const FUTURE_SKEW_MS = 60 * 60_000;
const STABLE_ID_OVERLAP_THRESHOLD = 0.5;

export interface BuildStoryPoolOptions {
  now?: number;
  previousPool?: StoryPool | null;
  maxAgeMs?: number;
  maxGzipBytes?: number;
  measureGzipBytes?: (json: string) => number;
}

function deterministicStoryId(reports: PoolReport[]): string {
  const seed = reports
    .map(r => normalizePoolUrl(r.url))
    .sort()
    .join('|');
  // Dual 32-bit FNV-1a for a compact, dependency-free deterministic hex ID
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i += 1) {
    const code = seed.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `story-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function findMatchingPreviousStory(
  normalizedUrls: string[],
  previousStories: PoolStory[],
  usedIds: Set<string>,
): PoolStory | null {
  if (normalizedUrls.length === 0 || previousStories.length === 0) return null;
  const currentSet = new Set(normalizedUrls);
  let best: PoolStory | null = null;
  let bestRatio = 0;
  let bestHits = 0;

  for (const prev of previousStories) {
    if (usedIds.has(prev.id)) continue;
    const prevUrls = new Set(prev.reports.map(r => normalizePoolUrl(r.url)));
    if (prevUrls.size === 0) continue;
    let hits = 0;
    for (const url of prevUrls) {
      if (currentSet.has(url)) hits += 1;
    }
    const denom = Math.max(currentSet.size, prevUrls.size);
    const ratio = hits / denom;
    if (ratio >= STABLE_ID_OVERLAP_THRESHOLD && (ratio > bestRatio || (ratio === bestRatio && hits > bestHits))) {
      best = prev;
      bestRatio = ratio;
      bestHits = hits;
    }
  }
  return best;
}

/**
 * Builds a privacy-safe, public StoryPool containing strictly title, URL,
 * sourceId, timestamp, and paywall flag (no teasers, images, bodies, or AI text).
 */
export function buildStoryPool(
  articles: NewsArticle[],
  sourcesById: ReadonlyMap<string, NewsSource>,
  options: BuildStoryPoolOptions = {},
): StoryPool {
  const now = options.now ?? Date.now();
  const maxAgeMs = options.maxAgeMs ?? POOL_MAX_AGE_MS;
  const maxGzipBytes = options.maxGzipBytes ?? MAX_POOL_GZIP_BYTES;
  const previousStories = options.previousPool?.stories ?? [];

  // Deduplicate by normalized URL and enforce the 48h window + safe HTTP(S) URLs
  const seenUrls = new Set<string>();
  const eligible: NewsArticle[] = [];
  for (const article of articles) {
    if (!article.title?.trim() || !article.link || !isSafeClientHttpUrl(article.link)) continue;
    const ts = Date.parse(article.publishedAt);
    if (!Number.isFinite(ts) || now - ts > maxAgeMs || ts - now > FUTURE_SKEW_MS) continue;
    const normUrl = normalizePoolUrl(article.link);
    if (seenUrls.has(normUrl)) continue;
    seenUrls.add(normUrl);
    eligible.push(article);
  }

  // Sort newest-first so clustering picks the freshest canonical lead
  eligible.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const clusters = clusterStories(eligible);
  const usedIds = new Set<string>();

  const stories: PoolStory[] = clusters.map(({ lead, reports }) => {
    const projectedReports: PoolReport[] = reports
      .map(report => ({
        sourceId: report.sourceId,
        title: report.title.trim().slice(0, 400),
        url: report.link.trim(),
        publishedAt: new Date(Date.parse(report.publishedAt)).toISOString(),
        paywalled: isLikelyPaywalledArticle(report),
      }))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

    const earliestMs = Math.min(...projectedReports.map(r => Date.parse(r.publishedAt)));
    const latestMs = Math.max(...projectedReports.map(r => Date.parse(r.publishedAt)));
    const normUrls = projectedReports.map(r => normalizePoolUrl(r.url));

    const matchedPrev = findMatchingPreviousStory(normUrls, previousStories, usedIds);
    let id = matchedPrev?.id ?? deterministicStoryId(projectedReports);
    let suffix = 1;
    while (usedIds.has(id)) {
      id = `${deterministicStoryId(projectedReports)}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    const prevFirstMs = matchedPrev ? Date.parse(matchedPrev.firstSeenAt) : Number.POSITIVE_INFINITY;
    const firstSeenAt = new Date(Math.min(earliestMs, prevFirstMs)).toISOString();
    const updatedAt = new Date(latestMs).toISOString();

    const languageSet = new Set<AppLanguage>();
    const regionSet = new Set<string>();
    for (const report of projectedReports) {
      const source = sourcesById.get(report.sourceId);
      if (source?.language) languageSet.add(source.language);
      if (source?.region) regionSet.add(source.region);
    }
    if (languageSet.size === 0) languageSet.add('de');

    return {
      id,
      firstSeenAt,
      updatedAt,
      category: lead.category,
      languages: [...languageSet],
      regions: [...regionSet],
      reports: projectedReports,
    };
  });

  // Prioritize multi-source stories, then most recently updated
  stories.sort((a, b) => {
    const uniqueA = new Set(a.reports.map(r => r.sourceId)).size;
    const uniqueB = new Set(b.reports.map(r => r.sourceId)).size;
    if (uniqueB !== uniqueA) return uniqueB - uniqueA;
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  });

  const pool: StoryPool = {
    version: 1,
    generatedAt: new Date(now).toISOString(),
    stories,
  };

  if (options.measureGzipBytes) {
    while (pool.stories.length > 0 && options.measureGzipBytes(JSON.stringify(pool)) > maxGzipBytes) {
      pool.stories.pop();
    }
  }

  return pool;
}
