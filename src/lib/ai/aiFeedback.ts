import { safeStorageGet, safeStorageRemove, safeStorageSet } from '../storage/storage';

export const AI_FEEDBACK_STORAGE_KEY = 'opennews_ai_feedback_v1';
const MAX_ENTRIES = 100;

export interface AIFeedbackEntry {
  id: string;
  createdAt: string;
  articleId: string;
  feature: 'summary' | 'askStory' | 'explainTerm' | 'whatsNew' | 'perspectives' | 'translate';
  providerLabel: string;
  note?: string;
}

export function getAIFeedbackLog(storage?: Storage | null): AIFeedbackEntry[] {
  const raw = safeStorageGet<unknown>(AI_FEEDBACK_STORAGE_KEY, [], storage ?? undefined);
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is AIFeedbackEntry => Boolean(
    item && typeof item === 'object' && typeof (item as AIFeedbackEntry).id === 'string',
  ));
}

/**
 * Records a local-only user report ("Ist das falsch? Melden").
 * Never sends data over the network.
 */
export function reportAIIssue(
  entry: Omit<AIFeedbackEntry, 'id' | 'createdAt'>,
  storage?: Storage | null,
): AIFeedbackEntry {
  const record: AIFeedbackEntry = {
    ...entry,
    note: entry.note?.trim().slice(0, 400) || undefined,
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [record, ...getAIFeedbackLog(storage)].slice(0, MAX_ENTRIES);
  safeStorageSet(AI_FEEDBACK_STORAGE_KEY, next, storage ?? undefined);
  return record;
}

export function clearAIFeedbackLog(storage?: Storage | null): void {
  safeStorageRemove(AI_FEEDBACK_STORAGE_KEY, storage ?? undefined);
}
