import { isSafeClientHttpUrl as isSafeHttpUrl } from '../api/clientHttpUrl';
import { transcriptFormat } from '../audio/transcript';
import { deduplicateAttachments, isTrackingPixelUrl } from '../reader/articleMedia';
import { extractYouTubeId } from '../reader/contentIdentity';
import type { MediaAttachment } from '../../types/news';
import {
  asArray,
  decodeHtmlEntities,
  extractFirstImageFromHtml,
  getText,
  isTinyImageAttributes,
  records,
} from './rssHtmlUtils';

export function pickImageUrl(item: Record<string, unknown>, rawHtml: string, channelImage?: string): string | undefined {
  for (const media of asArray(item['media:content'] as Record<string, unknown> | Record<string, unknown>[])) {
    const url = media?.['@_url'];
    const medium = media?.['@_medium'];
    const mime = String(media?.['@_type'] || '').toLowerCase();
    if (typeof url === 'string' && (medium === 'image' || mime.startsWith('image/')) && !isTrackingPixelUrl(url)) {
      return url;
    }
  }
  const group = item['media:group'] as Record<string, unknown> | undefined;
  const mediaThumbs = [...records(item['media:thumbnail']), ...records(group?.['media:thumbnail'])];
  for (const t of mediaThumbs) {
    const url = t?.['@_url'] as string | undefined;
    if (url && !isTrackingPixelUrl(url)) return url;
  }
  const enclosures = asArray(item['enclosure'] as Record<string, unknown> | Record<string, unknown>[]);
  for (const enc of enclosures) {
    const url = enc?.['@_url'] as string | undefined;
    const type = String(enc?.['@_type'] || '');
    if (url && type.startsWith('image/') && !isTrackingPixelUrl(url)) return url;
  }
  const itunesImage = item['itunes:image'] as Record<string, unknown> | undefined;
  if (itunesImage?.['@_href'] && !isTrackingPixelUrl(String(itunesImage['@_href']))) {
    return String(itunesImage['@_href']);
  }

  return extractFirstImageFromHtml(rawHtml) || channelImage;
}

export function pickChannelImageUrl(channel: Record<string, unknown> | undefined, baseUrl: string): string | undefined {
  if (!channel) return undefined;
  const candidates: unknown[] = [];
  const itunesImage = channel['itunes:image'] as Record<string, unknown> | string | undefined;
  if (typeof itunesImage === 'string') candidates.push(itunesImage);
  else if (itunesImage && typeof itunesImage === 'object') candidates.push(itunesImage['@_href'], itunesImage['#text']);
  const rssImage = channel.image as Record<string, unknown> | string | undefined;
  if (typeof rssImage === 'string') candidates.push(rssImage);
  else if (rssImage && typeof rssImage === 'object') candidates.push(rssImage.url, rssImage['@_href']);
  candidates.push(getText(channel.logo), getText(channel.icon));
  for (const thumb of records(channel['media:thumbnail'])) candidates.push(thumb['@_url']);

  for (const raw of candidates) {
    const resolved = mediaUrl(raw, baseUrl)?.href;
    if (resolved && !isTrackingPixelUrl(resolved)) return resolved;
  }
  return undefined;
}

export function parseDurationSeconds(raw: unknown): number | undefined {
  const text = getText(raw).trim();
  if (!text) return undefined;
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const secs = Math.round(Number(text));
    return secs > 0 && secs < 24 * 3600 ? secs : undefined;
  }
  const parts = text.split(':').map(part => Number(part.trim()));
  if (parts.length >= 2 && parts.length <= 3 && parts.every(n => Number.isFinite(n) && n >= 0)) {
    const secs = parts.length === 3
      ? parts[0] * 3600 + parts[1] * 60 + parts[2]
      : parts[0] * 60 + parts[1];
    return secs > 0 && secs < 24 * 3600 ? Math.round(secs) : undefined;
  }
  return undefined;
}

function extractItemDurationSec(item: Record<string, unknown>): number | undefined {
  const fromItunes = parseDurationSeconds(item['itunes:duration']);
  if (fromItunes) return fromItunes;
  for (const group of [item, ...records(item['media:group'])]) {
    for (const entry of records(group['media:content'])) {
      const fromMedia = parseDurationSeconds(entry['@_duration']);
      if (fromMedia) return fromMedia;
    }
  }
  return undefined;
}

/**
 * Cleanly terminates an oversized RSS/Atom XML prefix (e.g. a 9 MB podcast archive)
 * at the last complete </item> or </entry> tag so fast-xml-parser extracts all newest episodes.
 */
export function repairTruncatedFeedXml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('{')) return raw;

  const lastItemEnd = trimmed.lastIndexOf('</item>');
  if (lastItemEnd !== -1 && !/<\/rss>\s*$/i.test(trimmed) && !/<\/rdf:RDF>\s*$/i.test(trimmed)) {
    const head = trimmed.slice(0, lastItemEnd + '</item>'.length);
    if (/<rdf:RDF\b/i.test(head)) return `${head}\n</rdf:RDF>`;
    return `${head}\n</channel>\n</rss>`;
  }

  const lastEntryEnd = trimmed.lastIndexOf('</entry>');
  if (lastEntryEnd !== -1 && !/<\/feed>\s*$/i.test(trimmed)) {
    return `${trimmed.slice(0, lastEntryEnd + '</entry>'.length)}\n</feed>`;
  }

  return raw;
}

export function mediaUrl(value: unknown, base?: string): URL | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    const url = new URL(decodeHtmlEntities(value).trim(), base);
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password) return url;
  } catch {
    return undefined;
  }
}

export function collectMedia(
  item: Record<string, unknown>,
  link: string,
  feedUrl: string,
  html: string,
  htmlSummary: string,
  imageUrl?: string,
  attachments: unknown[] = [],
) {
  const base = mediaUrl(link, feedUrl)?.href || feedUrl;
  const media = new Map<string, MediaAttachment>();

  function add(value: unknown, rawMime?: unknown, medium?: unknown, portrait = false) {
    const url = mediaUrl(value, base);
    if (!url) return;
    const youtubeId = extractYouTubeId(url.href);
    if (youtubeId) {
      const embedUrl = `https://www.youtube-nocookie.com/embed/${youtubeId}`;
      const isShort = url.pathname.startsWith('/shorts/') || media.get(embedUrl)?.portrait;
      media.set(embedUrl, { type: 'youtube', url: embedUrl, ...(isShort && { portrait: true }) });
      return;
    }
    if (medium === 'embed') return;

    const mimeType = typeof rawMime === 'string' ? rawMime.toLowerCase().split(';')[0].trim() : undefined;
    const mimeCategory = mimeType?.split('/')[0];
    let type: MediaAttachment['type'] | undefined;
    if (mimeCategory === 'audio' || mimeCategory === 'video' || mimeCategory === 'image') type = mimeCategory;
    else if (medium === 'audio' || medium === 'video' || medium === 'image') type = medium;
    else if (/\.(mp3|m4a|ogg|oga|opus|aac|wav|flac)$/i.test(url.pathname)) type = 'audio';
    else if (/\.(mp4|m4v|webm|ogv|mov|m3u8)$/i.test(url.pathname) || mimeType === 'application/vnd.apple.mpegurl') type = 'video';
    else if (/\.(jpe?g|png|gif|webp|avif)$/i.test(url.pathname)) type = 'image';

    if (type === 'image' && isTrackingPixelUrl(url.href)) return;
    if (type && (!media.has(url.href) || (type === 'video' && portrait))) {
      media.set(url.href, { type, url: url.href, mimeType, ...(type === 'video' && portrait && { portrait: true }) });
    }
  }

  for (const enclosure of records(item.enclosure)) add(enclosure['@_url'], enclosure['@_type']);
  for (const enclosure of records(item.link)) {
    if (enclosure['@_rel'] === 'enclosure') add(enclosure['@_href'], enclosure['@_type']);
  }
  for (const attachment of records(attachments)) add(attachment.url, attachment.mime_type);

  for (const group of [item, ...records(item['media:group'])]) {
    for (const entry of records(group['media:content'])) {
      const width = Number(entry['@_width']);
      const height = Number(entry['@_height']);
      add(entry['@_url'], entry['@_type'], entry['@_medium'], width > 0 && height > width);
    }
    for (const player of records(group['media:player'])) add(player['@_url'], undefined, 'embed');
  }
  const atomContent = records(item.content)[0];
  if (atomContent) add(atomContent['@_src'], atomContent['@_type']);
  add(imageUrl, undefined, 'image');
  add(link, undefined, 'embed');

  for (const markup of new Set([html, htmlSummary])) {
    let cleaned = markup;
    for (let prev = ''; prev !== cleaned; ) {
      prev = cleaned;
      cleaned = cleaned.replace(/<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*[^>]*>/gi, '');
    }
    let parent: 'audio' | 'video' | undefined;
    for (const tag of cleaned.matchAll(/<(\/?)(audio|video|img|source|iframe)\b((?:"[^"]*"|'[^']*'|[^"'<>])*)>/gi)) {
      const name = tag[2].toLowerCase();
      if (name === 'audio' || name === 'video') parent = tag[1] ? undefined : name;
      if (tag[1]) continue;
      if (name === 'img' && isTinyImageAttributes(tag[3])) continue;
      const attributes = new Map(
        [...tag[3].matchAll(/([^\s=/"'<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)]
          .map((attribute) => [attribute[1].toLowerCase(), attribute[2] ?? attribute[3] ?? attribute[4]]),
      );
      if (name === 'source' && !parent) continue;
      const medium = name === 'img' ? 'image' : name === 'iframe' ? 'embed' : parent;
      add(attributes.get('src'), attributes.get('type'), medium);
    }
  }

  const transcript = [...records(item['podcast:transcript']), ...records(item['media:subTitle'])]
    .flatMap(entry => {
      const url = mediaUrl(entry['@_url'] ?? entry['@_href'], base);
      if (!url || url.protocol !== 'https:') return [];
      const format = transcriptFormat(entry['@_type'], url.href);
      return format ? [{ url: url.href, format }] : [];
    })[0];

  const chapters = records(item['podcast:chapters']).flatMap((entry) => {
    const url = mediaUrl(entry['@_url'], base);
    if (!url || url.protocol !== 'https:' || !isSafeHttpUrl(url.href)) return [];
    const rawType = typeof entry['@_type'] === 'string' ? entry['@_type'].split(';')[0].trim().toLowerCase() : '';
    return [{ url: url.href, type: rawType || 'application/json+chapters' }];
  })[0];

  const durationSec = extractItemDurationSec(item);
  const rawEntries = deduplicateAttachments([...media.values()]);
  const entries = durationSec
    ? rawEntries.map(entry => (entry.type === 'audio' || entry.type === 'video' ? { ...entry, durationSec } : entry))
    : rawEntries;
  const first = (type: MediaAttachment['type']) => entries.find(entry => entry.type === type)?.url;
  const resolvedImage = mediaUrl(imageUrl, base)?.href;
  const safeImage = resolvedImage && !isTrackingPixelUrl(resolvedImage) ? resolvedImage : undefined;
  return {
    media: entries.length ? entries : undefined,
    ...(transcript && { transcript }),
    ...(chapters && { chapters }),
    ...(durationSec && { durationSec }),
    imageUrl: first('image') || safeImage,
    videoUrl: first('video'),
    audioUrl: first('audio'),
    youtubeId: extractYouTubeId(first('youtube') || ''),
  };
}
