import { XMLParser } from 'fast-xml-parser';
import type { NewsArticle, NewsSource } from '../../types/news';
import { safeIsoDate } from './rssDateParsing';
import {
  asArray,
  cleanAuthor,
  decodeHtmlEntities,
  estimateReadingTime,
  extractFirstImageFromHtml,
  extractKeywords,
  extractParagraphs,
  getText,
  inferCategory,
  records,
  stripHtml,
} from './rssHtmlUtils';
import {
  collectMedia,
  mediaUrl,
  parseDurationSeconds,
  pickChannelImageUrl,
  pickImageUrl,
  repairTruncatedFeedXml,
} from './rssMediaUtils';

export {
  cleanAuthor,
  decodeHtmlEntities,
  estimateReadingTime,
  extractFirstImageFromHtml,
  extractKeywords,
  extractParagraphs,
  inferCategory,
  parseDurationSeconds,
  repairTruncatedFeedXml,
  safeIsoDate,
  stripHtml,
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  parseTagValue: false,
});

const BREAKING_CATEGORY_RE = /^(?:eilmeldung|breaking(?:\s+news)?|alerte|última\s+hora|ultima\s+hora|ultim['’]?ora|urgente)$/i;
const BREAKING_TITLE_RE = /^\s*(?:\+{3}\s*|(?:eilmeldung|breaking(?:\s+news)?|alerte|última\s+hora|ultima\s+hora|ultim['’]?ora|urgente)\s*[:\-–—|!])/iu;

function extractCategoryText(value: unknown): string {
  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    return String(record['#text'] || record['@_term'] || '');
  }
  return getText(value);
}

function detectBreaking(rawCategory: unknown, title: string): boolean {
  if (BREAKING_TITLE_RE.test(title)) return true;
  return asArray(rawCategory).some((category) => BREAKING_CATEGORY_RE.test(extractCategoryText(category).trim()));
}

function joinAuthors(entries: unknown[]): string | undefined {
  const names = entries
    .map((entry) => {
      if (typeof entry === 'string') return cleanAuthor(entry);
      if (typeof entry === 'object' && entry !== null) {
        const record = entry as Record<string, unknown>;
        return cleanAuthor(getText(record.name ?? record));
      }
      return undefined;
    })
    .filter((name): name is string => Boolean(name));
  return names.length ? [...new Set(names)].join(', ') : undefined;
}

const MAX_PARSE_CHARS = 2_000_000;

function parseFiniteMs(value: string): number {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

function sortAndLimitArticles(articles: NewsArticle[]): NewsArticle[] {
  return articles
    .filter((a) => a.title.length > 0)
    .sort((a, b) => parseFiniteMs(b.publishedAt) - parseFiniteMs(a.publishedAt))
    .slice(0, 25);
}

function makeStableId(sourceId: string, rawId: string, title: string): string {
  const base = `${sourceId}:${rawId || title}`;
  let hash = 2166136261;
  for (let i = 0; i < base.length; i++) {
    hash ^= base.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${sourceId}-${(hash >>> 0).toString(36)}`;
}

function buildNormalizedArticle(params: {
  source: NewsSource;
  rawId: string;
  title: string;
  summary: string;
  paragraphs: string[];
  link: string;
  author?: string;
  rawCategory: unknown;
  rawDate: unknown;
  fallbackNowIso: string;
  fallbackNowMs: number;
  media: Partial<NewsArticle>;
}): NewsArticle {
  const { source, rawId, title, summary, paragraphs, link, author, rawCategory, rawDate, fallbackNowIso, fallbackNowMs, media } = params;
  return {
    id: makeStableId(source.id, rawId || link, title),
    sourceId: source.id,
    sourceName: source.name,
    sourceShortCode: source.shortCode,
    sourceColor: source.accentColor,
    title,
    summary: summary || title,
    paragraphs,
    link: link || source.url,
    linkIsFeed: !link || link === source.url,
    author,
    category: inferCategory(rawCategory, title, summary, source.category),
    isBreaking: detectBreaking(rawCategory, title),
    publishedAt: safeIsoDate(rawDate, fallbackNowIso, fallbackNowMs),
    readingTimeMin: estimateReadingTime(`${title} ${paragraphs.join(' ')}`),
    ...media,
    keywords: extractKeywords(title, summary),
  };
}

export function parseFeedPayload(rawText: string, source: NewsSource): NewsArticle[] {
  const withoutBom = rawText.replace(/^\uFEFF/, '').trim();
  if (!withoutBom) return [];
  const trimmed = withoutBom.length > MAX_PARSE_CHARS
    ? repairTruncatedFeedXml(withoutBom.slice(0, MAX_PARSE_CHARS))
    : withoutBom.startsWith('{')
      ? withoutBom
      : repairTruncatedFeedXml(withoutBom);
  const fallbackNowMs = Date.now();
  const fallbackNowIso = new Date(fallbackNowMs).toISOString();

  // JSON Feed 1.0 / 1.1
  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed) as { items?: Array<Record<string, unknown>> };
      const items = Array.isArray(json.items) ? json.items : [];
      const mapped = items.map((item) => {
        const title = decodeHtmlEntities(String(item.title || 'Ohne Titel')).trim();
        const html = String(item.content_html || item.summary || item.content_text || '');
        const summary = stripHtml(String(item.summary || item.content_text || html)).slice(0, 280);
        const link = mediaUrl(String(item.url || item.external_url || ''), source.url)?.href || '';
        const paragraphs = extractParagraphs(html, summary);
        const imageUrl =
          typeof item.image === 'string'
            ? item.image
            : typeof item.banner_image === 'string'
              ? item.banner_image
              : extractFirstImageFromHtml(html);

        const attachments = Array.isArray(item.attachments) ? item.attachments : [];
        const media = collectMedia({}, link, source.url, html, String(item.summary || ''), imageUrl, attachments);
        const author = joinAuthors(Array.isArray(item.authors) ? item.authors : item.author ? [item.author] : []);

        return buildNormalizedArticle({
          source,
          rawId: String(item.id || link),
          title,
          summary,
          paragraphs,
          link,
          author,
          rawCategory: item.tags,
          rawDate: item.date_published || item.date_modified,
          fallbackNowIso,
          fallbackNowMs,
          media,
        });
      });
      return sortAndLimitArticles(mapped);
    } catch {
      return [];
    }
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = xmlParser.parse(trimmed) as Record<string, unknown>;
  } catch {
    const repaired = repairTruncatedFeedXml(trimmed);
    if (repaired === trimmed) return [];
    try {
      parsed = xmlParser.parse(repaired) as Record<string, unknown>;
    } catch {
      return [];
    }
  }

  // RSS 2.0 / RDF
  const rssChannel = (parsed.rss as Record<string, unknown> | undefined)?.channel as Record<string, unknown> | undefined;
  const rdfRoot = parsed['rdf:RDF'] as Record<string, unknown> | undefined;
  const rdfChannel = rdfRoot?.channel as Record<string, unknown> | undefined;
  const rssItems = rssChannel
    ? asArray(rssChannel.item as Record<string, unknown> | Record<string, unknown>[])
    : rdfRoot
      ? asArray(rdfRoot.item as Record<string, unknown> | Record<string, unknown>[])
      : [];

  if (rssItems.length > 0) {
    const channelImage =
      pickChannelImageUrl(rssChannel ?? rdfChannel, source.url) ?? pickChannelImageUrl(rdfRoot, source.url);
    const mapped = rssItems.map((item) => {
      const title = stripHtml(getText(item.title)) || 'Ohne Titel';
      const rawHtml =
        getText(item['content:encoded']) ||
        getText(item.description) ||
        getText(item['itunes:summary']);
      const rawSummary = stripHtml(getText(item.description) || rawHtml).slice(0, 280);
      const summary = /^(?:none|null|undefined|n\/a)$/i.test(rawSummary.trim()) ? '' : rawSummary;
      const link = mediaUrl(getText(item.link) || getText(item.guid), source.url)?.href || '';
      const paragraphs = extractParagraphs(rawHtml, summary);
      const media = collectMedia(item, link, source.url, rawHtml, getText(item.description), pickImageUrl(item, rawHtml, channelImage));
      const author = cleanAuthor(getText(item['dc:creator'] || item.author));

      return buildNormalizedArticle({
        source,
        rawId: getText(item.guid) || link,
        title,
        summary,
        paragraphs,
        link,
        author,
        rawCategory: item.category,
        rawDate: item.pubDate || item['dc:date'],
        fallbackNowIso,
        fallbackNowMs,
        media,
      });
    });
    return sortAndLimitArticles(mapped);
  }

  // Atom 1.0
  const atomFeed = parsed.feed as Record<string, unknown> | undefined;
  const atomChannelImage = pickChannelImageUrl(atomFeed, source.url);
  const atomEntries = atomFeed
    ? asArray(atomFeed.entry as Record<string, unknown> | Record<string, unknown>[])
    : [];

  const mappedAtom = atomEntries.map((entry) => {
    const title = stripHtml(getText(entry.title)) || 'Ohne Titel';
    const mediaGroup = records(entry['media:group'])[0];
    const rawHtml = getText(entry.content) || getText(entry.summary) || getText(mediaGroup?.['media:description']);
    const rawSummary = stripHtml(getText(entry.summary) || rawHtml).slice(0, 280);
    const summary = /^(?:none|null|undefined|n\/a)$/i.test(rawSummary.trim()) ? '' : rawSummary;
    const links = asArray(entry.link as Record<string, unknown> | Record<string, unknown>[]);
    const altLink = links.find((l) => !l['@_rel'] || l['@_rel'] === 'alternate');
    const link = mediaUrl(String(altLink?.['@_href'] || getText(entry.id)), source.url)?.href || '';
    const paragraphs = extractParagraphs(rawHtml, summary);
    const media = collectMedia(entry, link, source.url, rawHtml, getText(entry.summary), pickImageUrl(entry, rawHtml, atomChannelImage));
    const author = joinAuthors(asArray(entry.author as Record<string, unknown> | Record<string, unknown>[] | string | string[]));

    return buildNormalizedArticle({
      source,
      rawId: getText(entry.id) || link,
      title,
      summary,
      paragraphs,
      link,
      author,
      rawCategory: entry.category,
      rawDate: entry.published || entry.updated,
      fallbackNowIso,
      fallbackNowMs,
      media,
    });
  });
  return sortAndLimitArticles(mappedAtom);
}
