import type { HomeStory } from '../feeds/newsFeed.ts';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl.ts';
import { deriveStoryId } from './storyViewModel.ts';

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
  return [...new Set(story.reports.map(r => r.link).filter(url => isSafeClientHttpUrl(url)))].slice(0, MAX_SEEN_URLS);
}

export function followStory(
  entries: readonly FollowedStoryEntry[],
  story: HomeStory,
  options: { alertEnabled?: boolean; nowMs?: number } = {},
): FollowedStoryEntry[] {
  const nowMs = options.nowMs ?? Date.now();
  const storyId = deriveStoryId(story);
  const existing = entries.find(e => e.storyId === storyId);
  const seenReportUrls = normalizedReportUrls(story);
  const nextEntry: FollowedStoryEntry = {
    storyId,
    title: story.lead.title.slice(0, 300),
    followedAt: existing?.followedAt ?? nowMs,
    lastActivityAt: nowMs,
    seenReportUrls: [...new Set([...(existing?.seenReportUrls ?? []), ...seenReportUrls])].slice(0, MAX_SEEN_URLS),
    alertEnabled: options.alertEnabled ?? existing?.alertEnabled ?? false,
  };
  return [nextEntry, ...entries.filter(e => e.storyId !== storyId)].slice(0, MAX_FOLLOWED_STORIES);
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
  return entries.map(e =>
    e.storyId === storyId
      ? {
          ...e,
          lastActivityAt: Math.max(e.lastActivityAt, nowMs),
          seenReportUrls: [...new Set([...e.seenReportUrls, ...urls])].slice(0, MAX_SEEN_URLS),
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
  for (const story of stories) {
    byId.set(deriveStoryId(story), story);
  }
  const updates: FollowedStoryUpdate[] = [];
  for (const entry of entries) {
    const story = byId.get(entry.storyId);
    if (!story) continue;
    const seen = new Set(entry.seenReportUrls);
    const unseen = story.reports.filter(r => r.link && !seen.has(r.link));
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
