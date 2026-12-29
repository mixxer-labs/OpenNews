import { safeStorageGet, safeStorageRemove, safeStorageSet } from '../storage/storage';

export const AI_FEEDBACK_STORAGE_KEY = 'opennews_ai_feedback_v1';
const MAX_ENTRIES = 100;
const GITHUB_ISSUES_URL = 'https://github.com/mixxermannipro/OpenNews/issues/new';

export type AIReportCategory = 'inaccurate' | 'hallucination' | 'injection' | 'offensive' | 'other';

export interface AIFeedbackEntry {
  id: string;
  createdAt: string;
  articleId: string;
  feature: 'summary' | 'askStory' | 'explainTerm' | 'whatsNew' | 'perspectives' | 'translate';
  providerLabel: string;
  category?: AIReportCategory;
  note?: string;
}

export interface AIReportExportPreview {
  title: string;
  body: string;
  githubIssueUrl: string;
  mailtoUrl: string | null;
}

/**
 * Builds a privacy-safe, user-reviewed report preview without full article text
 * or personal identifiers. Never sends anything automatically.
 */
export function buildAIReportExport(params: {
  articleId: string;
  articleSource: string;
  feature: AIFeedbackEntry['feature'];
  providerLabel: string;
  category: AIReportCategory;
  note?: string;
  bullets?: readonly string[];
  supportEmail?: string;
}): AIReportExportPreview {
  const safeNote = (params.note ?? '').trim().slice(0, 400);
  const safeSource = params.articleSource.trim().slice(0, 120);
  const safeBullets = (params.bullets ?? []).slice(0, 4).map(b => `- ${b.trim().slice(0, 220)}`);
  const title = `[AI Report] ${params.category} (${params.feature})`;
  const body = [
    'OpenNews on-device AI content report (user-initiated, no telemetry)',
    `Category: ${params.category}`,
    `Feature: ${params.feature}`,
    `Model/Provider: ${params.providerLabel.slice(0, 120)}`,
    `Source: ${safeSource || 'unknown'}`,
    `Article ID: ${params.articleId.slice(0, 80)}`,
    safeBullets.length > 0 ? `\nExcerpt shown to user:\n${safeBullets.join('\n')}` : '',
    safeNote ? `\nUser note:\n${safeNote}` : '',
  ].filter(Boolean).join('\n');

  const githubIssueUrl = `${GITHUB_ISSUES_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  const email = (params.supportEmail ?? '').trim();
  const mailtoUrl = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
    : null;

  return { title, body, githubIssueUrl, mailtoUrl };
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
