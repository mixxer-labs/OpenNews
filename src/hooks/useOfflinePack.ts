import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { distinctArticles, type HomeStory } from '../lib/feeds/newsFeed';
import { useI18n } from '../lib/i18n/i18n';
import {
  getOfflineStorageStats,
  listOfflineArticleLinks,
  setProtectedOfflineLinks,
  type OfflineStorageStats,
} from '../lib/reader/offlineArticle';
import type { OfflinePackProgress } from '../lib/reader/offlinePack';
import { shouldPreloadOffline, type BatteryLike, type ConnectionLike } from '../lib/reader/readerExtras';
import {
  notifyStorageQuotaExceeded,
  OFFLINE_PACK_UPDATED_KEY,
  readPersistedTimestamp,
  writePersistedTimestamp,
} from '../lib/storage/storage';
import type { NewsArticle } from '../types/news';

async function readBatteryStatus(): Promise<BatteryLike | null> {
  if (typeof navigator === 'undefined') return null;
  const getBattery = (navigator as Navigator & { getBattery?: () => Promise<BatteryLike> }).getBattery;
  if (typeof getBattery !== 'function') return null;
  try {
    return await getBattery();
  } catch {
    return null;
  }
}

export function useOfflinePack({
  onboarded,
  cachedStorageReady,
  isLoadingFeeds,
  todayStories,
  allArticles,
  savedArticles,
  readingQueueIds,
  readIds,
  fullTextSourceIds,
  autoOfflinePreload,
  wifiOnlyDownloads = true,
}: {
  onboarded: boolean;
  cachedStorageReady: boolean;
  isLoadingFeeds: boolean;
  todayStories: HomeStory[];
  allArticles: NewsArticle[];
  savedArticles: Record<string, NewsArticle>;
  readingQueueIds: string[];
  readIds: string[];
  fullTextSourceIds: string[] | undefined;
  autoOfflinePreload: boolean;
  wifiOnlyDownloads?: boolean;
}) {
  const { t } = useI18n();
  const [offlineLinks, setOfflineLinks] = useState<Set<string>>(() => new Set());
  const [offlinePackProgress, setOfflinePackProgress] = useState<OfflinePackProgress | null>(null);
  const [offlinePackStatus, setOfflinePackStatus] = useState('');
  const [lastOfflinePackAt, setLastOfflinePackAt] = useState<number | null>(() =>
    readPersistedTimestamp(OFFLINE_PACK_UPDATED_KEY),
  );
  const [offlineStorageStats, setOfflineStorageStats] = useState<OfflineStorageStats | null>(null);
  const offlinePackAbortRef = useRef<AbortController | null>(null);
  const offlineStatusTimerRef = useRef<number | undefined>(undefined);

  const protectedLinks = useMemo(() => {
    const links = new Set<string>();
    for (const article of Object.values(savedArticles)) {
      if (article.link) links.add(article.link);
    }
    for (const id of readingQueueIds) {
      const link = savedArticles[id]?.link;
      if (link) links.add(link);
    }
    return links;
  }, [savedArticles, readingQueueIds]);

  useEffect(() => {
    setProtectedOfflineLinks(protectedLinks);
  }, [protectedLinks]);

  const editionArticles = useMemo(() => {
    const savedList = distinctArticles([
      ...readingQueueIds.map(id => savedArticles[id]).filter((a): a is NewsArticle => Boolean(a)),
      ...Object.values(savedArticles),
    ]);
    return distinctArticles([
      ...savedList,
      ...todayStories.map(story => story.lead),
      ...allArticles,
    ]);
  }, [todayStories, allArticles, savedArticles, readingQueueIds]);

  const refreshOfflineLinks = useCallback(async () => {
    try {
      const [links, stats] = await Promise.all([
        listOfflineArticleLinks(),
        getOfflineStorageStats(),
      ]);
      setOfflineLinks(new Set(links));
      setOfflineStorageStats(stats);
    } catch {
      // Ignore IndexedDB unavailability
    }
  }, []);

  useEffect(() => {
    void refreshOfflineLinks();
  }, [refreshOfflineLinks]);

  useEffect(() => () => {
    offlinePackAbortRef.current?.abort();
    window.clearTimeout(offlineStatusTimerRef.current);
  }, []);

  // Datensparendes, akkuschonendes Hintergrund-Preloading im Leerlauf (WLAN-only per Standard)
  useEffect(() => {
    if (!onboarded || !cachedStorageReady || isLoadingFeeds || !todayStories.length) return;
    const controller = new AbortController();
    let idleId: number | undefined;
    const startPreload = async () => {
      if (controller.signal.aborted) return;
      const connection = (navigator as Navigator & { connection?: ConnectionLike }).connection;
      const battery = await readBatteryStatus();
      if (controller.signal.aborted) return;
      if (!shouldPreloadOffline(navigator.onLine, connection, { wifiOnly: wifiOnlyDownloads, battery })) {
        return;
      }
      const allowedFullText = new Set(fullTextSourceIds ?? []);
      if (autoOfflinePreload) {
        void import('../lib/reader/offlinePack')
          .then(({ downloadArticlesForOffline }) =>
            downloadArticlesForOffline(editionArticles, {
              maxCount: 15,
              manual: false,
              readIds: new Set(readIds),
              fullTextSourceIds: allowedFullText,
              protectedLinks,
              signal: controller.signal,
            }),
          )
          .then(result => {
            if (!controller.signal.aborted && result.newlySaved > 0) {
              const now = Date.now();
              if (writePersistedTimestamp(OFFLINE_PACK_UPDATED_KEY, now)) {
                setLastOfflinePackAt(now);
              }
              void refreshOfflineLinks();
            }
          })
          .catch(() => {});
        return;
      }
      if (allowedFullText.size === 0) return;
      const todayLeads = todayStories.slice(0, 4).map(story => story.lead).filter(a => allowedFullText.has(a.sourceId));
      const prioritySaved = distinctArticles([
        ...readingQueueIds.map(id => savedArticles[id]).filter((a): a is NewsArticle => Boolean(a)),
        ...Object.values(savedArticles).slice(0, 3),
      ]).filter(a => allowedFullText.has(a.sourceId));
      if (!todayLeads.length && !prioritySaved.length) return;
      void import('../lib/reader/offlinePreload')
        .then(({ runIntelligentOfflinePreload }) =>
          runIntelligentOfflinePreload(todayLeads, prioritySaved, {
            maxCount: 3,
            wifiOnly: wifiOnlyDownloads,
            battery,
            protectedLinks,
            signal: controller.signal,
          }),
        )
        .then(() => {
          if (!controller.signal.aborted) void refreshOfflineLinks();
        })
        .catch(() => {});
    };
    const timer = window.setTimeout(() => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (typeof ric === 'function') {
        idleId = ric(() => { void startPreload(); }, { timeout: 3000 });
      } else {
        void startPreload();
      }
    }, 4200);
    return () => {
      window.clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idleId !== undefined && typeof cic === 'function') cic(idleId);
      controller.abort();
    };
  }, [onboarded, cachedStorageReady, isLoadingFeeds, todayStories, readingQueueIds, savedArticles, fullTextSourceIds, autoOfflinePreload, wifiOnlyDownloads, editionArticles, protectedLinks, readIds, refreshOfflineLinks]);

  const handleDownloadOfflinePack = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setOfflinePackStatus(t('offlineBanner'));
      window.clearTimeout(offlineStatusTimerRef.current);
      offlineStatusTimerRef.current = window.setTimeout(() => setOfflinePackStatus(''), 4500);
      return;
    }
    offlinePackAbortRef.current?.abort();
    const controller = new AbortController();
    offlinePackAbortRef.current = controller;
    setOfflinePackStatus('');
    try {
      const { downloadArticlesForOffline } = await import('../lib/reader/offlinePack');
      const result = await downloadArticlesForOffline(editionArticles, {
        maxCount: 25,
        manual: true,
        readIds: new Set(readIds),
        fullTextSourceIds: new Set(fullTextSourceIds ?? []),
        protectedLinks,
        signal: controller.signal,
        onProgress: progress => {
          if (!controller.signal.aborted) setOfflinePackProgress(progress);
        },
      });
      if (controller.signal.aborted) return;
      const [latestLinks, latestStats] = await Promise.all([
        listOfflineArticleLinks().then(links => new Set(links)).catch(() => offlineLinks),
        getOfflineStorageStats().catch(() => null),
      ]);
      setOfflineLinks(latestLinks);
      if (latestStats) setOfflineStorageStats(latestStats);
      setOfflinePackProgress(null);
      if (result.newlySaved > 0 || result.alreadyOffline > 0) {
        const now = Date.now();
        if (writePersistedTimestamp(OFFLINE_PACK_UPDATED_KEY, now)) {
          setLastOfflinePackAt(now);
        }
      }
      if (result.quotaExceeded) {
        notifyStorageQuotaExceeded();
      }
      setOfflinePackStatus(
        result.quotaExceeded
          ? t('storageQuotaMessage')
          : result.newlySaved > 0
            ? t('offlinePackDone', { count: result.newlySaved })
            : t('offlinePackAllCached', { count: latestLinks.size }),
      );
      window.clearTimeout(offlineStatusTimerRef.current);
      offlineStatusTimerRef.current = window.setTimeout(() => setOfflinePackStatus(''), 5000);
    } catch {
      if (!controller.signal.aborted) {
        setOfflinePackProgress(null);
      }
    } finally {
      if (offlinePackAbortRef.current === controller) {
        offlinePackAbortRef.current = null;
      }
    }
  }, [editionArticles, readIds, fullTextSourceIds, protectedLinks, offlineLinks, t]);

  const handleCancelOfflinePack = useCallback(() => {
    offlinePackAbortRef.current?.abort();
    offlinePackAbortRef.current = null;
    setOfflinePackProgress(null);
  }, []);

  return {
    offlineLinks,
    offlinePackProgress,
    offlinePackStatus,
    lastOfflinePackAt,
    offlineStorageStats,
    refreshOfflineLinks,
    handleDownloadOfflinePack,
    handleCancelOfflinePack,
  };
}
