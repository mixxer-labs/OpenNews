import type { NewsArticle } from '../../types/news';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl';
import { decodeHtmlEntities } from '../feeds/rssHtmlUtils';

const MAX_IMPORTED_BOOKMARKS = 200;

function makeBookmarkId(url: string): string {
  let hash = 2166136261;
  for (let i = 0; i < url.length; i++) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `imported-${(hash >>> 0).toString(36)}`;
}

function safeTimestampIso(raw: string | undefined, fallbackIso: string): string {
  if (!raw) return fallbackIso;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 946_684_800) {
    const ms = num > 10_000_000_000 ? num : num * 1000;
    const d = new Date(ms);
    if (Number.isFinite(d.getTime())) return d.toISOString();
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : fallbackIso;
}

/**
 * Parses Pocket (`ril_export.html`), Omnivore, or standard browser Netscape HTML bookmark exports
 * into clean OpenNews `NewsArticle` items with strict URL validation.
 */
export function parseBookmarkImportHtml(html: string, nowIso: string = new Date().toISOString()): NewsArticle[] {
  if (!html) return [];
  const results: NewsArticle[] = [];
  const seenUrls = new Set<string>();
  const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;

  for (const match of html.matchAll(anchorRe)) {
    const attrs = match[1] ?? '';
    const rawTitle = decodeHtmlEntities((match[2] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/i);
    const rawHref = decodeHtmlEntities(hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '').trim();
    if (!rawHref || !isSafeClientHttpUrl(rawHref)) continue;

    let hostname = 'web';
    let normalizedUrl = rawHref;
    try {
      const parsed = new URL(rawHref);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      hostname = parsed.hostname.replace(/^www\./i, '') || 'web';
      normalizedUrl = parsed.href;
    } catch {
      continue;
    }

    if (seenUrls.has(normalizedUrl)) continue;
    seenUrls.add(normalizedUrl);

    const dateMatch = attrs.match(/\b(?:time_added|add_date)\s*=\s*["']?([^"'\s>]+)/i);
    const publishedAt = safeTimestampIso(dateMatch?.[1], nowIso);
    const title = rawTitle || hostname;

    results.push({
      id: makeBookmarkId(normalizedUrl),
      sourceId: 'imported-bookmark',
      sourceName: hostname,
      sourceShortCode: hostname.slice(0, 2).toUpperCase(),
      sourceColor: '#4b5563',
      title,
      summary: title,
      paragraphs: [],
      link: normalizedUrl,
      category: 'society',
      isBreaking: false,
      publishedAt,
      readingTimeMin: 3,
      keywords: [],
    });

    if (results.length >= MAX_IMPORTED_BOOKMARKS) break;
  }

  return results;
}

/**
 * Prepends Obsidian/Logseq-compatible YAML frontmatter to exported markdown content.
 */
export function buildObsidianMarkdownExport(markdownBody: string, count: number, now: Date = new Date()): string {
  const dateStr = now.toISOString().slice(0, 10);
  const frontmatter = [
    '---',
    'app: OpenNews',
    `exported_at: ${dateStr}`,
    `items: ${Math.max(0, Math.floor(count))}`,
    'tags: [opennews, bookmarks]',
    '---',
    '',
  ].join('\n');
  return `${frontmatter}${markdownBody.trimStart()}`;
}
