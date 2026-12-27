import type { HomeStory } from '../feeds/newsFeed.ts';
import { deriveStoryId } from './storyViewModel.ts';

export const LAST_VISIT_KEY = 'opennews_last_visit_at';
export const STORY_SEEN_MAP_KEY = 'opennews_story_seen_v1';
export const SINCE_YOU_LEFT_THRESHOLD_MS = 8 * 60 * 60_000;
export const MAX_SEEN_STORY_ENTRIES = 300;

export interface SinceYouLeftUpdate {
  storyId: string;
  story: HomeStory;
  newReportsCount: number;
  isNewStory: boolean;
}

export interface SinceYouLeftResult {
  gapMs: number;
  updates: SinceYouLeftUpdate[];
}

export function computeSinceYouLeft(
  stories: readonly HomeStory[],
  lastVisitAtMs: number | null,
  seenByStory: Readonly<Record<string, number>>,
  nowMs: number = Date.now(),
): SinceYouLeftResult | null {
  if (lastVisitAtMs === null || !Number.isFinite(lastVisitAtMs)) return null;
  const gapMs = nowMs - lastVisitAtMs;
  if (gapMs <= SINCE_YOU_LEFT_THRESHOLD_MS) return null;

  const updates: SinceYouLeftUpdate[] = [];
  for (const story of stories) {
    const storyId = deriveStoryId(story);
    const seenAt = seenByStory[storyId] ?? lastVisitAtMs;
    const timestamps = story.reports
      .map(report => Date.parse(report.publishedAt))
      .filter(ts => Number.isFinite(ts));
    if (timestamps.length === 0) continue;

    const earliest = Math.min(...timestamps);
    const newReportsCount = timestamps.filter(ts => ts > seenAt).length;
    if (newReportsCount === 0) continue;

    const isNewStory = earliest > lastVisitAtMs && seenByStory[storyId] === undefined;
    updates.push({ storyId, story, newReportsCount, isNewStory });
  }

  if (updates.length === 0) return null;
  updates.sort((a, b) => {
    if (b.newReportsCount !== a.newReportsCount) return b.newReportsCount - a.newReportsCount;
    return (Date.parse(b.story.lead.publishedAt) || 0) - (Date.parse(a.story.lead.publishedAt) || 0);
  });
  return { gapMs, updates };
}

export function markStoriesSeen(
  previous: Readonly<Record<string, number>>,
  stories: readonly HomeStory[],
  nowMs: number = Date.now(),
): Record<string, number> {
  const merged = new Map<string, number>(Object.entries(previous));
  for (const story of stories) {
    merged.set(deriveStoryId(story), nowMs);
  }
  const entries = [...merged.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_SEEN_STORY_ENTRIES);
  return Object.fromEntries(entries);
}

export function readLastVisitAt(): number | null {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(LAST_VISIT_KEY) : null;
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLastVisitAt(nowMs: number = Date.now()): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LAST_VISIT_KEY, String(Math.floor(nowMs)));
    }
  } catch {
    // Ignore storage failures
  }
}

export function readStorySeenMap(): Record<string, number> {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORY_SEEN_MAP_KEY) : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        out[key] = value;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function writeStorySeenMap(map: Readonly<Record<string, number>>): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORY_SEEN_MAP_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage failures
  }
}
