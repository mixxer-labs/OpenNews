import type { NewsCategory } from '../../types/news';
import type { HomeStory } from '../feeds/newsFeed';
import { countDistinctPublishers } from '../stories/storyIdentity';
import { normalizeFilterText } from './keywordFilter';

export interface CalmModeConfig {
  enabled: boolean;
  stressKeywords: string[];
  dampenedTopics: NewsCategory[];
}

export const DEFAULT_STRESS_KEYWORDS: readonly string[] = [
  'tote',
  'todesopfer',
  'anschlag',
  'explosion',
  'amoklauf',
  'massaker',
  'kriegsverbrechen',
  'raketenangriff',
  'bombenangriff',
  'erdbeben',
  'katastrophe',
  'deadly',
  'attack',
  'shooting',
  'airstrike',
  'casualties',
];

export const DEFAULT_CALM_MODE: CalmModeConfig = {
  enabled: false,
  stressKeywords: [...DEFAULT_STRESS_KEYWORDS],
  dampenedTopics: [],
};

export type CalmHomeStory = HomeStory & {
  calmDampened?: boolean;
  plainTextOnly?: boolean;
};

/**
 * Parses a comma- or newline-separated list of user-editable stress keywords.
 * Drops entries shorter than 2 characters and deduplicates case-insensitively.
 */
export function parseStressKeywordInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,\n;]+/)) {
    const normalized = normalizeFilterText(part);
    if (normalized.length < 2 || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= 100) break;
  }
  return result;
}

function storyMatchesStressKeyword(story: HomeStory, keywords: readonly string[]): boolean {
  if (keywords.length === 0) return false;
  const hay = normalizeFilterText(
    `${story.lead.title} ${story.lead.summary} ${(story.lead.keywords ?? []).join(' ')}`,
  );
  if (!hay) return false;
  const words = hay.split(' ');
  return keywords.some(kw => {
    const needle = normalizeFilterText(kw);
    if (needle.length < 2) return false;
    if (needle.includes(' ')) {
      return ` ${hay} `.includes(` ${needle} `);
    }
    return words.some(word => word === needle || (needle.length >= 5 && word.includes(needle)));
  });
}

/**
 * Applies the user-controlled calm mode without AI sentiment guessing.
 * Matching stories are dampened (moved after calm stories) rather than deleted.
 * Critical breaking stories (publisher-flagged AND >= 3 distinct publishers) remain
 * in priority order as plain-text lines without dramatic imagery.
 */
export function applyCalmMode(
  stories: readonly HomeStory[],
  config?: CalmModeConfig,
): CalmHomeStory[] {
  if (!config?.enabled) return stories as CalmHomeStory[];

  const dampenedTopics = new Set<NewsCategory>(config.dampenedTopics);
  const stressKeywords = config.stressKeywords;
  const regular: CalmHomeStory[] = [];
  const dampened: CalmHomeStory[] = [];

  for (const story of stories) {
    const matchesKeyword = storyMatchesStressKeyword(story, stressKeywords);
    const matchesTopic = dampenedTopics.has(story.lead.category);
    if (!matchesKeyword && !matchesTopic) {
      regular.push(story);
      continue;
    }

    const isCriticalBreaking =
      story.lead.isBreaking === true && countDistinctPublishers(story.reports) >= 3;

    if (isCriticalBreaking) {
      regular.push({ ...story, plainTextOnly: true });
    } else {
      dampened.push({
        ...story,
        calmDampened: true,
        ...(matchesKeyword ? { plainTextOnly: true } : {}),
      });
    }
  }

  return [...regular, ...dampened];
}
