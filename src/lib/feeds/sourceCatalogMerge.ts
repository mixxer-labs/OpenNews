import { DEFAULT_SOURCES, legacyCatalogUrls } from './catalog.ts';
import { resolveArticleCategoryId } from '../storage/idMigrations.ts';
import type { NewsSource } from '../../types/news.ts';

/**
 * Merges persisted custom/subscribed sources with the current catalog so newly
 * added default sources can always be subscribed, updated, or preset-filtered.
 */
export function mergeCatalogSources(storedSources: readonly NewsSource[]): NewsSource[] {
  const saved = new Map(storedSources.map(source => [source.id, source]));
  return [
    ...storedSources
      .filter(source => source.isCustom)
      .map(source => ({ ...source, category: resolveArticleCategoryId(source.category, 'society') })),
    ...DEFAULT_SOURCES.map(source => {
      const previous = saved.get(source.id);
      if (!previous) return source;
      const url = previous.url === legacyCatalogUrls[source.id] ? source.url : previous.url;
      return {
        ...source,
        ...previous,
        category: resolveArticleCategoryId(previous.category, source.category),
        region: previous.region ?? source.region,
        tags: previous.tags ?? source.tags,
        url,
        format: url === source.url && source.id === 'hackernews' ? source.format : previous.format,
      };
    }),
  ];
}
