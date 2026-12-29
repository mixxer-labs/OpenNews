import { Capacitor } from '@capacitor/core';
import type { NewsArticle } from '../../types/news';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy';
import { isOfflineStorageSupported, readOfflineArticle, storeOfflineArticle } from './offlineArticle';
import { selectArticlesToPreload, shouldPreloadOffline, type BatteryLike, type ConnectionLike } from './readerExtras';

const preloadedSessionLinks = new Set<string>();
const SESSION_PRELOAD_BUDGET = 3;
let sessionPreloadAttempts = 0;

export function resetPreloadSessionForTests(): void {
  preloadedSessionLinks.clear();
  sessionPreloadAttempts = 0;
}

interface PreloadExtractResult {
  paragraphs?: string[];
  headingIndexes?: number[];
  ogImage?: string;
  unavailable?: boolean;
}

/**
 * Gently preloads a small budget of saved/queued or top Today text articles into IndexedDB
 * in the background when online, Wi-Fi-only by default, and not on Save-Data / low battery.
 */
export async function runIntelligentOfflinePreload(
  todayArticles: NewsArticle[],
  savedArticles: NewsArticle[],
  options: {
    maxCount?: number;
    signal?: AbortSignal;
    wifiOnly?: boolean;
    battery?: BatteryLike | null;
    protectedLinks?: ReadonlySet<string>;
    extractArticle?: (article: NewsArticle, signal?: AbortSignal) => Promise<PreloadExtractResult | null>;
  } = {},
): Promise<number> {
  if (typeof window === 'undefined' || !isOfflineStorageSupported()) return 0;

  const remainingBudget = Math.max(0, SESSION_PRELOAD_BUDGET - sessionPreloadAttempts);
  if (remainingBudget === 0) return 0;

  const preloadOptions = { wifiOnly: options.wifiOnly ?? true, battery: options.battery };
  const nav = navigator as Navigator & { connection?: ConnectionLike };
  if (!shouldPreloadOffline(navigator.onLine, nav.connection, preloadOptions)) return 0;

  const limit = Math.min(options.maxCount ?? remainingBudget, remainingBudget);
  const candidates = selectArticlesToPreload(
    todayArticles,
    savedArticles,
    preloadedSessionLinks,
    limit,
  );
  if (!candidates.length) return 0;

  let storedCount = 0;
  for (const article of candidates) {
    if (options.signal?.aborted) break;
    if (sessionPreloadAttempts >= SESSION_PRELOAD_BUDGET) break;
    if (!shouldPreloadOffline(navigator.onLine, nav.connection, preloadOptions)) break;
    if (isLikelyPaywalledArticle(article)) continue;

    preloadedSessionLinks.add(article.link);
    try {
      const existing = await readOfflineArticle(article.link).catch(() => undefined);
      if (existing) continue;

      sessionPreloadAttempts++;
      let data: PreloadExtractResult | null;
      if (options.extractArticle) {
        data = await options.extractArticle(article, options.signal);
      } else if (Capacitor.isNativePlatform()) {
        const { extractNativeArticle } = await import('../feeds/nativeFeed');
        data = await extractNativeArticle(article.link, article.title);
      } else {
        const response = await fetch(
          `/api/article/extract?url=${encodeURIComponent(article.link)}&title=${encodeURIComponent(article.title.slice(0, 200))}&preload=1`,
          { signal: options.signal },
        );
        if (!response.ok) continue;
        data = (await response.json()) as PreloadExtractResult;
      }
      if (!data || data.unavailable) continue;
      const paragraphs = data.paragraphs?.length ? data.paragraphs : article.paragraphs.length >= 2 ? article.paragraphs : [];
      if (!paragraphs.filter(Boolean).length) continue;

      await storeOfflineArticle(
        article.link,
        paragraphs,
        data.headingIndexes ?? [],
        article.imageUrl || data.ogImage,
        { manual: false, protectedLinks: options.protectedLinks },
      );
      storedCount++;
    } catch {
      // Non-fatal: background preload skips blocked or slow publishers silently.
    }
  }
  return storedCount;
}
