import type { NewsArticle, NotificationSettings } from '../../types/news';
import { clusterStories } from '../search/storyClusters';
import { countDistinctPublishers } from '../stories/storyIdentity';

/**
 * Filters alert candidates so that when `minBreakingSources === 3`, only stories
 * corroborated by at least 3 distinct publishers are eligible to notify the user.
 */
export function filterAlertCandidatesByMinSources(
  candidates: readonly NewsArticle[],
  allArticles: readonly NewsArticle[],
  settings: Pick<NotificationSettings, 'minBreakingSources'>,
): NewsArticle[] {
  const minSources = settings.minBreakingSources ?? 1;
  if (minSources <= 1 || candidates.length === 0) {
    return [...candidates];
  }

  const pool = allArticles.length > 0 ? allArticles : candidates;
  const clusters = clusterStories([...pool]);
  const countsByArticleId = new Map<string, number>();

  for (const cluster of clusters) {
    const publisherCount = countDistinctPublishers(cluster.reports);
    for (const report of cluster.reports) {
      countsByArticleId.set(report.id, publisherCount);
    }
  }

  return candidates.filter(article => (countsByArticleId.get(article.id) ?? 1) >= minSources);
}
