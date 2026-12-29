import { isFeedPayloadLike } from '../../src/lib/feeds/feedDiscovery.ts';

/**
 * Pure logic for the weekly feed health check: which catalog sources count
 * as video paths, whether a response body really is a feed, and the
 * consecutive-failure threshold that keeps one transient blip from
 * opening an issue. IO lives in scripts/check-feeds.mjs.
 */

export function classifyFeedKind(source) {
  const url = typeof source.url === 'string' ? source.url : '';
  if (url.includes('youtube.com/feeds/videos.xml')) return 'video';
  const tags = Array.isArray(source.tags) ? source.tags : [];
  if (tags.some((tag) => ['video', 'clips', 'shorts'].includes(String(tag).toLowerCase()))) return 'video';
  return 'feed';
}

export function buildHealthTargets(sources) {
  const byUrl = new Map();
  for (const source of sources) {
    if (!source || typeof source.url !== 'string' || !source.url.startsWith('http')) continue;
    const kind = classifyFeedKind(source);
    const existing = byUrl.get(source.url);
    if (existing) {
      if (kind === 'video') existing.kind = 'video';
      if (typeof source.name === 'string' && source.name && !existing.names.includes(source.name)) {
        existing.names.push(source.name);
      }
    } else {
      byUrl.set(source.url, {
        kind,
        url: source.url,
        names: typeof source.name === 'string' && source.name ? [source.name] : [],
      });
    }
  }
  return [...byUrl.values()];
}

export function assessFeedBody(kind, body, contentType = '') {
  if (!isFeedPayloadLike(body, contentType)) {
    return { ok: false, detail: 'invalid-body' };
  }
  // A video path that answers 200 with an empty shell (no entry/item) is
  // broken for the Medien tab even though the HTTP status looks fine.
  if (kind === 'video' && !/<(entry|item)\b/i.test(body)) {
    return { ok: false, detail: 'no-entries' };
  }
  return { ok: true };
}

export function updateFailureCounts(previousCounts, results, threshold = 2) {
  const counts = { ...(previousCounts ?? {}) };
  const reportable = [];
  const belowThreshold = [];
  for (const result of results) {
    if (result.ok) {
      delete counts[result.url];
      continue;
    }
    const consecutiveFailures = (counts[result.url] ?? 0) + 1;
    counts[result.url] = consecutiveFailures;
    const entry = { ...result, consecutiveFailures };
    if (consecutiveFailures >= threshold) reportable.push(entry);
    else belowThreshold.push(entry);
  }
  // Prune counters for URLs that no longer exist in the catalog.
  const seen = new Set(results.map((r) => r.url));
  for (const url of Object.keys(counts)) {
    if (!seen.has(url)) delete counts[url];
  }
  return { counts, reportable, belowThreshold };
}

export function isTransientFailure(result) {
  if (!result || result.ok) return false;
  if (typeof result.status === 'string') return true;
  if (result.status === 429 || result.status >= 500) return true;
  // Issue #544: CDNs/WAFs (e.g. CloudFront on ESPN) can answer HTTP 202 Accepted
  // with an empty or challenge body; treat that as transient so one retry runs.
  return result.status === 202;
}

export function decodeFeedResponseBytes(bytes, contentType = '') {
  if (!bytes || bytes.byteLength === 0) return '';
  let charset = '';
  const headerMatch = String(contentType || '').match(/charset\s*=\s*["']?([^"'\s;]+)/i);
  if (headerMatch?.[1]) {
    charset = headerMatch[1].trim().toLowerCase();
  } else {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.byteLength, 1024)));
    const xmlMatch = head.match(/<\?xml[^>]+encoding\s*=\s*["']([^"']+)["']/i);
    if (xmlMatch?.[1]) charset = xmlMatch[1].trim().toLowerCase();
  }
  let decoded;
  if (charset && charset !== 'utf-8' && charset !== 'utf8') {
    try {
      decoded = new TextDecoder(charset).decode(bytes);
    } catch {
      decoded = new TextDecoder('utf-8').decode(bytes);
    }
  } else {
    decoded = new TextDecoder('utf-8').decode(bytes);
  }
  return decoded.replace(/^\uFEFF/, '');
}

export function formatFailureLine(item) {
  const names = Array.isArray(item.names) && item.names.length ? ` (${item.names.join(', ')})` : '';
  const detail = item.detail ? ` ${item.detail}` : '';
  return `- [${item.kind}] ${item.url}${names} (${item.status}${detail}, ${item.consecutiveFailures}× in Folge)`;
}

export function formatBelowThresholdLine(item, threshold = 2) {
  const detail = item.detail ? ` ${item.detail}` : '';
  return `note: - [${item.kind}] ${item.url} (${item.status}${detail}, ${item.consecutiveFailures}/${threshold})`;
}
