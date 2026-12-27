import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle, PersonalizationProfile } from '../../types/news.ts';
import { countDistinctPublishers } from './storyViewModel.ts';

export type EditionMinutes = 3 | 5 | 10;
export type EditionSlot = 'morning' | 'evening';

export const EDITION_STORY_COUNTS: Readonly<Record<EditionMinutes, number>> = {
  3: 5,
  5: 8,
  10: 15,
};

export const EDITION_PROGRESS_KEY = 'opennews_edition_progress_v1';

export interface EditionItem {
  story: HomeStory;
  publisherCount: number;
  isOutsideInterests: boolean;
}

export interface DailyEdition {
  editionKey: string;
  slot: EditionSlot;
  minutes: EditionMinutes;
  targetCount: number;
  items: EditionItem[];
  generatedAt: string;
}

export interface EditionProgressState {
  editionKey: string;
  minutes: EditionMinutes;
  readIds: string[];
  completedAt?: string;
}

export function resolveEditionSlot(now: Date = new Date()): EditionSlot {
  return now.getHours() < 15 ? 'morning' : 'evening';
}

export function formatLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTopInterestedCategories(profile: PersonalizationProfile): Set<string> {
  const entries = Object.entries(profile.topicWeights ?? {})
    .filter(([, weight]) => Number.isFinite(weight) && weight > 0)
    .sort((a, b) => b[1] - a[1]);
  return new Set(entries.slice(0, 2).map(([cat]) => cat));
}

function importanceScore(story: HomeStory, nowMs: number): number {
  const publishers = countDistinctPublishers(story.reports);
  const ageHours = Math.max(0, (nowMs - (Date.parse(story.lead.publishedAt) || nowMs)) / 3_600_000);
  const recencyBonus = Math.max(0, 24 - ageHours) * 0.15;
  return publishers * 3 + recencyBonus;
}

function interestBonus(article: NewsArticle, profile: PersonalizationProfile): number {
  const topicWeight = profile.topicWeights?.[article.category] ?? 0;
  const sourceWeight = profile.sourceWeights?.[article.sourceId] ?? 0;
  return Math.max(0, topicWeight) * 0.4 + Math.max(0, sourceWeight) * 0.25;
}

/**
 * Builds a finite morning/evening edition (3/5/10 min -> 5/8/15 stories).
 * Guarantees at least one high-importance story outside the user's top
 * interests when available. Never auto-appends beyond the target count.
 */
export function buildEdition(
  stories: readonly HomeStory[],
  profile: PersonalizationProfile,
  minutes: EditionMinutes,
  now: Date = new Date(),
): DailyEdition {
  const slot = resolveEditionSlot(now);
  const editionKey = `${formatLocalDateKey(now)}-${slot}`;
  const targetCount = EDITION_STORY_COUNTS[minutes];
  const nowMs = now.getTime();
  const topCategories = getTopInterestedCategories(profile);

  const uniqueStories: HomeStory[] = [];
  const seenLeadIds = new Set<string>();
  for (const story of stories) {
    if (seenLeadIds.has(story.lead.id)) continue;
    seenLeadIds.add(story.lead.id);
    uniqueStories.push(story);
  }

  const scored = uniqueStories.map(story => ({
    story,
    publisherCount: countDistinctPublishers(story.reports),
    importance: importanceScore(story, nowMs),
    score: importanceScore(story, nowMs) + interestBonus(story.lead, profile),
    isOutside: topCategories.size > 0 && !topCategories.has(story.lead.category),
  }));

  scored.sort((a, b) => b.score - a.score);

  const selected: EditionItem[] = [];
  const selectedIds = new Set<string>();

  // Reserve 1 slot for an important story outside the user's top interests when available
  const outsideCandidates = scored
    .filter(item => item.isOutside)
    .sort((a, b) => b.importance - a.importance);
  const guaranteedOutside = targetCount > 0 ? outsideCandidates[0] : undefined;

  const mainPool = guaranteedOutside
    ? scored.filter(item => item.story.lead.id !== guaranteedOutside.story.lead.id)
    : scored;

  const mainLimit = guaranteedOutside ? Math.max(0, targetCount - 1) : targetCount;
  for (const entry of mainPool) {
    if (selected.length >= mainLimit) break;
    selected.push({
      story: entry.story,
      publisherCount: entry.publisherCount,
      isOutsideInterests: entry.isOutside,
    });
    selectedIds.add(entry.story.lead.id);
  }

  if (guaranteedOutside && !selectedIds.has(guaranteedOutside.story.lead.id) && selected.length < targetCount) {
    selected.push({
      story: guaranteedOutside.story,
      publisherCount: guaranteedOutside.publisherCount,
      isOutsideInterests: true,
    });
  }

  return {
    editionKey,
    slot,
    minutes,
    targetCount,
    items: selected,
    generatedAt: now.toISOString(),
  };
}

export function loadEditionProgress(editionKey: string): EditionProgressState {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(EDITION_PROGRESS_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EditionProgressState>;
      if (
        parsed.editionKey === editionKey
        && (parsed.minutes === 3 || parsed.minutes === 5 || parsed.minutes === 10)
        && Array.isArray(parsed.readIds)
      ) {
        return {
          editionKey,
          minutes: parsed.minutes,
          readIds: parsed.readIds.filter((id): id is string => typeof id === 'string'),
          completedAt: typeof parsed.completedAt === 'string' ? parsed.completedAt : undefined,
        };
      }
    }
  } catch {
    // Ignore restricted/corrupt storage
  }
  return { editionKey, minutes: 3, readIds: [] };
}

export function saveEditionProgress(state: EditionProgressState): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(EDITION_PROGRESS_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage failures
  }
}
