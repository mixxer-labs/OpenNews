import type { ArticleCategory, NewsArticle, NewsSource } from '../../types/news.ts';
import { normalizePoolUrl, type StoryPool } from './poolSchema.ts';

function toArticleCategory(category: string, fallback: ArticleCategory): ArticleCategory {
  return category === 'all' || category === 'for-you' ? fallback : (category as ArticleCategory);
}

/**
 * Merges a public StoryPool into locally fetched articles without copying
 * teasers or images into pool entries. Local articles always keep their own
 * teasers, images, and paragraphs while gaining `poolStoryId`.
 */
export function mergePoolIntoArticles(
  localArticles: NewsArticle[],
  pool: StoryPool | null,
  catalogSources: readonly NewsSource[],
): NewsArticle[] {
  if (!pool || pool.stories.length === 0) return localArticles;

  const sourcesById = new Map<string, NewsSource>(catalogSources.map(s => [s.id, s]));
  const localByUrl = new Map<string, NewsArticle>();
  for (const article of localArticles) {
    if (article.link) {
      localByUrl.set(normalizePoolUrl(article.link), article);
    }
  }

  const annotatedLocal = new Map<string, NewsArticle>();
  const poolOnly: NewsArticle[] = [];
  const seenPoolUrls = new Set<string>();

  for (const story of pool.stories) {
    for (const report of story.reports) {
      const normUrl = normalizePoolUrl(report.url);
      if (seenPoolUrls.has(normUrl)) continue;
      seenPoolUrls.add(normUrl);

      const localMatch = localByUrl.get(normUrl);
      if (localMatch) {
        annotatedLocal.set(localMatch.id, {
          ...localMatch,
          poolStoryId: story.id,
          ...(localMatch.isPaywalled === undefined ? { isPaywalled: report.paywalled } : {}),
        });
        continue;
      }

      const source = sourcesById.get(report.sourceId);
      const category = toArticleCategory(story.category, source?.category ?? 'politics');
      poolOnly.push({
        id: `pool-${story.id}-${report.sourceId}-${normUrl.slice(-16).replace(/[^a-z0-9]/gi, '')}`,
        sourceId: report.sourceId,
        sourceName: source?.name ?? report.sourceId,
        sourceShortCode: source?.shortCode ?? report.sourceId.slice(0, 2).toUpperCase(),
        sourceColor: source?.accentColor ?? '#64748B',
        title: report.title,
        summary: '',
        paragraphs: [],
        link: report.url,
        category,
        publishedAt: report.publishedAt,
        readingTimeMin: 2,
        keywords: [],
        fromPool: true,
        poolStoryId: story.id,
        isPaywalled: report.paywalled,
      });
    }
  }

  const mergedLocal = localArticles.map(article => annotatedLocal.get(article.id) ?? article);
  return poolOnly.length > 0 ? [...mergedLocal, ...poolOnly] : mergedLocal;
}
