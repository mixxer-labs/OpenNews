import type { NewsArticle } from '../../types/news';

export interface StoryUpdateDiff {
  hasChanges: boolean;
  newReports: NewsArticle[];
  newSourceNames: string[];
  newHeadlines: string[];
  summaryLines: string[];
}

/**
 * Computes a deterministic, zero-AI diff of what arrived in a followed story
 * since the user last read it (`lastSeenAtMs`).
 */
export function computeWhatsNewDiff(
  reports: readonly NewsArticle[],
  lastSeenAtMs: number,
  seenReportIds?: ReadonlySet<string>,
): StoryUpdateDiff {
  const fresh = reports
    .filter(article => {
      if (seenReportIds?.has(article.id)) return false;
      const pubMs = Date.parse(article.publishedAt);
      if (Number.isNaN(pubMs)) return false;
      return pubMs > lastSeenAtMs;
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const newSourceNames = [...new Set(fresh.map(a => a.sourceName))];
  const newHeadlines = [...new Set(fresh.map(a => a.title.trim()).filter(Boolean))];
  const summaryLines = fresh.slice(0, 5).map(a => `${a.sourceName}: ${a.title.trim()}`);

  return {
    hasChanges: fresh.length > 0,
    newReports: fresh,
    newSourceNames,
    newHeadlines,
    summaryLines,
  };
}
