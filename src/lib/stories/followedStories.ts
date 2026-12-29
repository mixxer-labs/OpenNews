import type { HomeStory } from '../feeds/newsFeed.ts';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl.ts';
import { normalizePoolUrl } from './poolSchema.ts';
import { deriveStoryId } from './storyIdentity.ts';

export const FOLLOWED_STORIES_KEY = 'opennews_followed_stories_v1';
export const FOLLOW_EXPIRY_MS = 14 * 24 * 60 * 60_000;
const MAX_FOLLOWED_STORIES = 100;
const MAX_SEEN_URLS = 80;

export interface FollowedStoryEntry {
  storyId: string;
  title: string;
  followedAt: number;
  lastActivityAt: number;
  seenReportUrls: string[];
  alertEnabled: boolean;
}

export interface FollowedStoryUpdate {
  storyId: string;
  title: string;
  newReportCount: number;
  latestAt: number;
  alertEnabled: boolean;
}

function normalizedReportUrls(story: HomeStory): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const report of story.reports) {
    if (!report.link || !isSafeClientHttpUrl(report.link)) continue;
    const norm = normalizePoolUrl(report.link);
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out.slice(-MAX_SEEN_URLS);
}

function mergeSeenUrls(existing: readonly string[], incoming: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const url of [...existing, ...incoming]) {
    const norm = normalizePoolUrl(url);
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out.slice(-MAX_SEEN_URLS);
}

function findMatchingStoryForEntry(
  entry: FollowedStoryEntry,
  byId: ReadonlyMap<string, HomeStory>,
  stories: readonly HomeStory[],
  normalizedByStory: ReadonlyMap<HomeStory, string[]>,
): HomeStory | null {
  const exact = byId.get(entry.storyId);
  if (exact) return exact;
  if (entry.seenReportUrls.length === 0) return null;

  const entryUrls = new Set(entry.seenReportUrls.map(url => normalizePoolUrl(url)));
  let bestStory: HomeStory | null = null;
  let bestOverlap = 0;
  for (const story of stories) {
    const urls = normalizedByStory.get(story) ?? [];
    let overlap = 0;
    for (const url of urls) {
      if (entryUrls.has(url)) overlap += 1;
    }
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestStory = story;
    }
  }
  return bestOverlap > 0 ? bestStory : null;
}

function entryMatchesStory(entry: FollowedStoryEntry, storyId: string, storyUrls: ReadonlySet<string>): boolean {
  if (entry.storyId === storyId) return true;
  if (entry.seenReportUrls.length === 0) return false;
  return entry.seenReportUrls.some(url => storyUrls.has(normalizePoolUrl(url)));
}

export function followStory(
  entries: readonly FollowedStoryEntry[],
  story: HomeStory,
  options: { alertEnabled?: boolean; nowMs?: number } = {},
): FollowedStoryEntry[] {
  const nowMs = options.nowMs ?? Date.now();
  const storyId = deriveStoryId(story);
  const seenReportUrls = normalizedReportUrls(story);
  const storyUrlSet = new Set(seenReportUrls);
  const existing = entries.find(e => entryMatchesStory(e, storyId, storyUrlSet));
  const nextEntry: FollowedStoryEntry = {
    storyId,
    title: story.lead.title.slice(0, 300),
    followedAt: existing?.followedAt ?? nowMs,
    lastActivityAt: nowMs,
    seenReportUrls: mergeSeenUrls(existing?.seenReportUrls ?? [], seenReportUrls),
    alertEnabled: options.alertEnabled ?? existing?.alertEnabled ?? false,
  };
  return [
    nextEntry,
    ...entries.filter(e => !entryMatchesStory(e, storyId, storyUrlSet)),
  ].slice(0, MAX_FOLLOWED_STORIES);
}

export function unfollowStory(
  entries: readonly FollowedStoryEntry[],
  storyId: string,
): FollowedStoryEntry[] {
  return entries.filter(e => e.storyId !== storyId);
}

export function toggleFollowAlert(
  entries: readonly FollowedStoryEntry[],
  storyId: string,
  alertEnabled: boolean,
): FollowedStoryEntry[] {
  return entries.map(e => (e.storyId === storyId ? { ...e, alertEnabled } : e));
}

export function markFollowedStorySeen(
  entries: readonly FollowedStoryEntry[],
  story: HomeStory,
  nowMs: number = Date.now(),
): FollowedStoryEntry[] {
  const storyId = deriveStoryId(story);
  const urls = normalizedReportUrls(story);
  const storyUrlSet = new Set(urls);
  return entries.map(e =>
    entryMatchesStory(e, storyId, storyUrlSet)
      ? {
          ...e,
          lastActivityAt: Math.max(e.lastActivityAt, nowMs),
          seenReportUrls: mergeSeenUrls(e.seenReportUrls, urls),
        }
      : e,
  );
}

export function pruneExpiredFollowedStories(
  entries: readonly FollowedStoryEntry[],
  nowMs: number = Date.now(),
): FollowedStoryEntry[] {
  return entries.filter(e => nowMs - e.lastActivityAt <= FOLLOW_EXPIRY_MS);
}

export function computeFollowedUpdates(
  entries: readonly FollowedStoryEntry[],
  stories: readonly HomeStory[],
): FollowedStoryUpdate[] {
  if (entries.length === 0 || stories.length === 0) return [];
  const byId = new Map<string, HomeStory>();
  const normalizedByStory = new Map<HomeStory, string[]>();
  for (const story of stories) {
    byId.set(deriveStoryId(story), story);
    normalizedByStory.set(story, normalizedReportUrls(story));
  }
  const updates: FollowedStoryUpdate[] = [];
  for (const entry of entries) {
    const story = findMatchingStoryForEntry(entry, byId, stories, normalizedByStory);
    if (!story) continue;
    const seen = new Set(entry.seenReportUrls.map(url => normalizePoolUrl(url)));
    const unseenUrls = new Set<string>();
    const unseen = story.reports.filter(r => {
      if (!r.link || !isSafeClientHttpUrl(r.link)) return false;
      const norm = normalizePoolUrl(r.link);
      if (seen.has(norm) || unseenUrls.has(norm)) return false;
      unseenUrls.add(norm);
      return true;
    });
    if (unseen.length === 0) continue;
    const latestAt = Math.max(
      ...unseen.map(r => Date.parse(r.publishedAt) || 0),
      entry.lastActivityAt,
    );
    updates.push({
      storyId: entry.storyId,
      title: story.lead.title,
      newReportCount: unseen.length,
      latestAt,
      alertEnabled: entry.alertEnabled,
    });
  }
  updates.sort((a, b) => b.latestAt - a.latestAt);
  return updates;
}

export function sanitizeFollowedStories(input: unknown): FollowedStoryEntry[] {
  if (!Array.isArray(input)) return [];
  const out: FollowedStoryEntry[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const storyId = typeof obj.storyId === 'string' ? obj.storyId.trim().slice(0, 120) : '';
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 300) : '';
    const followedAt = typeof obj.followedAt === 'number' && Number.isFinite(obj.followedAt) ? obj.followedAt : 0;
    const lastActivityAt = typeof obj.lastActivityAt === 'number' && Number.isFinite(obj.lastActivityAt) ? obj.lastActivityAt : followedAt;
    if (!storyId || !title || followedAt <= 0 || seen.has(storyId)) continue;
    seen.add(storyId);
    const seenReportUrls = Array.isArray(obj.seenReportUrls)
      ? obj.seenReportUrls
          .filter((u): u is string => typeof u === 'string' && isSafeClientHttpUrl(u))
          .slice(0, MAX_SEEN_URLS)
      : [];
    out.push({
      storyId,
      title,
      followedAt,
      lastActivityAt: Math.max(followedAt, lastActivityAt),
      seenReportUrls,
      alertEnabled: obj.alertEnabled === true,
    });
    if (out.length >= MAX_FOLLOWED_STORIES) break;
  }
  return out;
}

export function readFollowedStories(nowMs: number = Date.now()): FollowedStoryEntry[] {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(FOLLOWED_STORIES_KEY) : null;
    if (!raw) return [];
    return pruneExpiredFollowedStories(sanitizeFollowedStories(JSON.parse(raw)), nowMs);
  } catch {
    return [];
  }
}

export function writeFollowedStories(entries: readonly FollowedStoryEntry[]): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FOLLOWED_STORIES_KEY, JSON.stringify(entries.slice(0, MAX_FOLLOWED_STORIES)));
    }
  } catch {
    // Ignore storage failures
  }
}
