import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import {
  listOfflineArticleLinks,
  readAllOfflineArticleTexts,
  readOfflineArticle,
  setOfflineStoreAdapterForTests,
  storeOfflineArticle,
  type OfflineArticleRecord,
  type OfflineStoreAdapter,
} from './offlineArticle.ts';
import { downloadArticlesForOffline } from './offlinePack.ts';
import { resetPreloadSessionForTests, runIntelligentOfflinePreload } from './offlinePreload.ts';

function createMemoryAdapter(): OfflineStoreAdapter {
  const map = new Map<string, OfflineArticleRecord>();
  return {
    async get(link) { return map.get(link); },
    async put(record) { map.set(record.link, record); },
    async delete(link) { map.delete(link); },
    async getAll() { return [...map.values()]; },
  };
}

function makeArt(id: string, overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id,
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: `Titel ${id}`,
    summary: `Zusammenfassung für ${id}.`,
    paragraphs: [`Feed-Absatz für ${id}.`],
    link: `https://tagesschau.de/${id}`,
    category: 'politics',
    publishedAt: '2026-12-11T09:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
    ...overrides,
  };
}

test('downloadArticlesForOffline saves full text for free articles, falls back to feed text, and skips already cached', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);

  try {
    await storeOfflineArticle('https://tagesschau.de/already', ['Schon gespeichert'], [], undefined, { manual: true });

    const articles = [
      makeArt('already'),
      makeArt('free-1'),
      makeArt('fallback-1', { sourceId: 'other-src' }),
    ];

    const progressUpdates: number[] = [];
    const result = await downloadArticlesForOffline(articles, {
      fullTextSourceIds: new Set(['tagesschau']),
      onProgress: p => progressUpdates.push(p.completed),
      extractArticle: async art => {
        if (art.id === 'free-1') {
          return { paragraphs: ['Extrahierter Volltext 1.', 'Extrahierter Volltext 2.'], headingIndexes: [] };
        }
        return null;
      },
    });

    assert.equal(result.alreadyOffline, 1);
    assert.equal(result.newlySaved, 2);
    assert.equal(result.failed, 0);
    assert.ok(progressUpdates.length >= 2);

    const freeStored = await readOfflineArticle('https://tagesschau.de/free-1');
    assert.deepEqual(freeStored?.paragraphs, ['Extrahierter Volltext 1.', 'Extrahierter Volltext 2.']);

    const fallbackStored = await readOfflineArticle('https://tagesschau.de/fallback-1');
    assert.deepEqual(fallbackStored?.paragraphs, ['Feed-Absatz für fallback-1.']);

    const links = await listOfflineArticleLinks();
    assert.equal(links.length, 3);

    const texts = await readAllOfflineArticleTexts();
    assert.ok(texts['https://tagesschau.de/free-1'].includes('Extrahierter Volltext'));
  } finally {
    setOfflineStoreAdapterForTests(null);
  }
});

test('downloadArticlesForOffline skips extraction on paywalled items and stops cleanly on QuotaExceededError', async () => {
  const map = new Map<string, OfflineArticleRecord>();
  const adapter: OfflineStoreAdapter = {
    async get(link) { return map.get(link); },
    async put(record) {
      if (record.link.includes('quota-hit')) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(record.link, record);
    },
    async delete(link) { map.delete(link); },
    async getAll() { return [...map.values()]; },
  };
  setOfflineStoreAdapterForTests(adapter);

  const extracted: string[] = [];
  try {
    const articles = [
      makeArt('pw', { title: '(S+) Plus-Text', link: 'https://www.spiegel.de/plus/1' }),
      makeArt('quota-hit', { link: 'https://tagesschau.de/quota-hit' }),
      makeArt('after-quota', { link: 'https://tagesschau.de/after-quota' }),
    ];

    const result = await downloadArticlesForOffline(articles, {
      concurrency: 1,
      fullTextSourceIds: new Set(['tagesschau']),
      extractArticle: async art => {
        extracted.push(art.id);
        return { paragraphs: ['Extrahierter Text.'] };
      },
    });

    assert.equal(extracted.includes('pw'), false);
    assert.equal(result.quotaExceeded, true);
    assert.equal(result.failed, 1);
    assert.equal(map.has('https://tagesschau.de/after-quota'), false);
  } finally {
    setOfflineStoreAdapterForTests(null);
  }
});

test('runIntelligentOfflinePreload skips paywalled articles and respects Wi-Fi-only & battery flags', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  resetPreloadSessionForTests();
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalNavigator = globalThis.navigator;
  (globalThis as { window?: unknown }).window = {};

  const extractedIds: string[] = [];
  const recordExtract = async (art: NewsArticle) => {
    extractedIds.push(art.id);
    return { paragraphs: ['Volltext 1.', 'Volltext 2.'] };
  };
  try {
    const paywalled = makeArt('pw-1', {
      sourceId: 'spiegel',
      title: '(S+) Exklusive Analyse',
      link: 'https://www.spiegel.de/plus/analyse-1',
    });
    const free = makeArt('free-1', {
      sourceId: 'tagesschau',
      link: 'https://www.tagesschau.de/inland/free-1',
    });

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: true, connection: { type: 'cellular', effectiveType: '4g', saveData: false } },
    });
    const skippedCount = await runIntelligentOfflinePreload([free], [], {
      extractArticle: recordExtract,
    });
    assert.equal(skippedCount, 0);
    assert.deepEqual(extractedIds, []);

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: true, connection: { type: 'wifi', effectiveType: '4g', saveData: false } },
    });
    const savedCount = await runIntelligentOfflinePreload([paywalled, free], [], {
      extractArticle: recordExtract,
    });
    assert.equal(savedCount, 1);
    assert.deepEqual(extractedIds, ['free-1']);
    assert.equal(await readOfflineArticle(paywalled.link), undefined);
    assert.deepEqual((await readOfflineArticle(free.link))?.paragraphs, ['Volltext 1.', 'Volltext 2.']);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: originalNavigator });
    setOfflineStoreAdapterForTests(null);
    resetPreloadSessionForTests();
  }
});
