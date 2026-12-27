import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fetchPublic, readPublicText } from '../src/lib/api/publicHttp.ts';
import { isPublisherOptedOut, OPENNEWS_USER_AGENT } from '../src/lib/api/publisherPolicy.ts';
import { DEFAULT_SOURCES } from '../src/lib/feeds/catalog.ts';
import { parseFeedPayload } from '../src/lib/feeds/rssParser.ts';
import { buildStoryPool, MAX_POOL_GZIP_BYTES } from '../src/lib/stories/poolBuilder.ts';
import { parseStoryPool, type StoryPool } from '../src/lib/stories/poolSchema.ts';
import type { NewsArticle, NewsSource } from '../src/types/news.ts';

const CONCURRENCY = 5;
const FEED_TIMEOUT_MS = 10_000;
const MAX_FEED_BYTES = 2 * 1024 * 1024;
const HARD_MAX_GZIP_BYTES = 300 * 1024;

interface EtagCacheEntry {
  etag?: string;
  lastModified?: string;
}

type EtagCache = Record<string, EtagCacheEntry>;

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx < 0 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

function readJsonFile<T>(filePath: string | undefined): T | null {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

async function fetchOneSource(
  source: NewsSource,
  etagCache: EtagCache,
  previousReportsBySource: ReadonlyMap<string, NewsArticle[]>,
): Promise<{ articles: NewsArticle[]; ok: boolean }> {
  const headers: Record<string, string> = {
    'User-Agent': OPENNEWS_USER_AGENT,
    Accept: 'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, */*;q=0.5',
  };
  const previousArticles = previousReportsBySource.get(source.id) ?? [];
  const cached = previousArticles.length > 0 ? etagCache[source.id] : undefined;
  if (cached?.etag) headers['If-None-Match'] = cached.etag;
  if (cached?.lastModified) headers['If-Modified-Since'] = cached.lastModified;

  try {
    const response = await fetchPublic(source.url, {
      headers,
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    if (response.status === 304) {
      return { articles: previousArticles, ok: true };
    }
    if (!response.ok) {
      console.warn(`[story-pool] Skip ${source.id}: HTTP ${response.status}`);
      return { articles: previousArticles, ok: false };
    }
    const rawText = await readPublicText(response, MAX_FEED_BYTES);
    const etag = response.headers.get('etag') ?? undefined;
    const lastModified = response.headers.get('last-modified') ?? undefined;
    if (etag || lastModified) {
      etagCache[source.id] = { etag, lastModified };
    }
    const parsed = parseFeedPayload(rawText, source);
    return { articles: parsed, ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[story-pool] Skip ${source.id}: ${msg}`);
    return { articles: previousArticles, ok: false };
  }
}

function indexPreviousArticles(pool: StoryPool | null, sourcesById: ReadonlyMap<string, NewsSource>): Map<string, NewsArticle[]> {
  const bySource = new Map<string, NewsArticle[]>();
  if (!pool) return bySource;
  for (const story of pool.stories) {
    for (const report of story.reports) {
      const source = sourcesById.get(report.sourceId);
      if (!source) continue;
      const article: NewsArticle = {
        id: `${report.sourceId}-${report.url}`,
        sourceId: report.sourceId,
        sourceName: source.name,
        sourceShortCode: source.shortCode,
        sourceColor: source.accentColor,
        title: report.title,
        summary: '',
        paragraphs: [],
        link: report.url,
        category: story.category === 'all' || story.category === 'for-you' ? source.category : story.category,
        publishedAt: report.publishedAt,
        readingTimeMin: 1,
        keywords: [],
      };
      const list = bySource.get(report.sourceId);
      if (list) list.push(article);
      else bySource.set(report.sourceId, [article]);
    }
  }
  return bySource;
}

async function main(): Promise<void> {
  const outPath = getArg('--out') ?? 'pool.json';
  const prevPath = getArg('--previous');
  const etagCachePath = getArg('--etag-cache');
  const optOutCsv = process.env.OPENNEWS_OPTOUT_DOMAINS;

  const previousRaw = readJsonFile<unknown>(prevPath);
  const previousPool: StoryPool | null = previousRaw ? parseStoryPool(previousRaw) : null;
  const etagCache: EtagCache = readJsonFile<EtagCache>(etagCachePath) ?? {};

  const textSources = DEFAULT_SOURCES.filter(
    source =>
      (source.format === 'rss' || source.format === 'atom' || source.format === 'json')
      && !isPublisherOptedOut(source.url, optOutCsv),
  );
  const sourcesById = new Map<string, NewsSource>(textSources.map(s => [s.id, s]));
  const previousReportsBySource = indexPreviousArticles(previousPool, sourcesById);

  const articles: NewsArticle[] = [];
  let cursor = 0;
  let okCount = 0;
  let failCount = 0;

  async function worker(): Promise<void> {
    while (cursor < textSources.length) {
      const idx = cursor;
      cursor += 1;
      const source = textSources[idx];
      const result = await fetchOneSource(source, etagCache, previousReportsBySource);
      if (result.ok) {
        okCount += 1;
        articles.push(...result.articles);
      } else {
        failCount += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, textSources.length) }, () => worker()));

  const pool = buildStoryPool(articles, sourcesById, {
    now: Date.now(),
    previousPool,
    maxGzipBytes: MAX_POOL_GZIP_BYTES,
    measureGzipBytes: json => gzipSync(Buffer.from(json, 'utf8')).byteLength,
  });

  const validated = parseStoryPool(pool);
  if (!validated) {
    throw new Error('Generated StoryPool failed strict schema validation.');
  }

  const json = JSON.stringify(validated);
  const gzipBytes = gzipSync(Buffer.from(json, 'utf8')).byteLength;
  if (gzipBytes >= HARD_MAX_GZIP_BYTES) {
    throw new Error(`StoryPool gzip size ${gzipBytes} exceeds hard cap of ${HARD_MAX_GZIP_BYTES} bytes.`);
  }

  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, `${json}\n`, 'utf8');

  if (etagCachePath) {
    fs.mkdirSync(path.dirname(path.resolve(etagCachePath)), { recursive: true });
    fs.writeFileSync(etagCachePath, `${JSON.stringify(etagCache)}\n`, 'utf8');
  }

  console.log(
    `[story-pool] Built ${validated.stories.length} stories from ${okCount} ok / ${failCount} skipped feeds (${gzipBytes} bytes gzip).`,
  );
}

main().catch(err => {
  console.error('[story-pool] Fatal error:', err);
  process.exit(1);
});
