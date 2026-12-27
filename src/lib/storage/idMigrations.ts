import type { ArticleCategory, NewsCategory } from '../../types/feed';

export const CANONICAL_HOME_TABS = ['today', 'for-you', 'latest'] as const;
export type CanonicalHomeTab = typeof CANONICAL_HOME_TABS[number];

export const CANONICAL_ARTICLE_CATEGORIES = [
  'politics',
  'economy',
  'technology',
  'science',
  'europe',
  'society',
  'culture',
  'sport',
] as const satisfies readonly ArticleCategory[];

export const LEGACY_HOME_TAB_MAP: Readonly<Record<string, CanonicalHomeTab>> = {
  today: 'today',
  'for-you': 'for-you',
  latest: 'latest',
  Heute: 'today',
  'Für dich': 'for-you',
  Neueste: 'latest',
  Alle: 'latest',
};

export const LEGACY_CATEGORY_MAP: Readonly<Record<string, NewsCategory>> = {
  all: 'all',
  'for-you': 'for-you',
  politics: 'politics',
  economy: 'economy',
  technology: 'technology',
  science: 'science',
  europe: 'europe',
  society: 'society',
  culture: 'culture',
  sport: 'sport',
  Alle: 'all',
  'Für dich': 'for-you',
  Politik: 'politics',
  Wirtschaft: 'economy',
  Technologie: 'technology',
  Wissenschaft: 'science',
  Europa: 'europe',
  Gesellschaft: 'society',
  Kultur: 'culture',
  Sport: 'sport',
};

const ARTICLE_CATEGORY_SET = new Set<string>(CANONICAL_ARTICLE_CATEGORIES);

export function resolveHomeTab(value: unknown): CanonicalHomeTab {
  if (typeof value === 'string') {
    const mapped = LEGACY_HOME_TAB_MAP[value];
    if (mapped) return mapped;
  }
  return 'today';
}

export function resolveCategoryId(value: unknown): NewsCategory | undefined {
  if (typeof value !== 'string') return undefined;
  return LEGACY_CATEGORY_MAP[value.trim()];
}

export function resolveArticleCategoryId(
  value: unknown,
  fallback: ArticleCategory = 'society',
): ArticleCategory {
  const resolved = resolveCategoryId(value);
  if (resolved && ARTICLE_CATEGORY_SET.has(resolved)) {
    return resolved as ArticleCategory;
  }
  return fallback;
}

export function migrateCategoryList(values: unknown): ArticleCategory[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<ArticleCategory>();
  const result: ArticleCategory[] = [];
  for (const item of values) {
    const mapped = resolveCategoryId(item);
    if (!mapped || !ARTICLE_CATEGORY_SET.has(mapped)) continue;
    const cat = mapped as ArticleCategory;
    if (!seen.has(cat)) {
      seen.add(cat);
      result.push(cat);
    }
  }
  return result;
}

export function migrateCategoryWeightMap(
  input: Record<string, number>,
  mode: 'max' | 'sum' = 'max',
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [rawKey, value] of Object.entries(input)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const mapped = LEGACY_CATEGORY_MAP[rawKey];
    const key = mapped ?? rawKey;
    if (key in result) {
      result[key] = mode === 'sum' ? result[key] + value : Math.max(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}
