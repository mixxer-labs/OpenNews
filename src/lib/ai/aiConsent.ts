import { safeStorageGet, safeStorageRemove, safeStorageSet } from '../storage/storage';
import type { AIProviderId } from '../../types/news';

export const AI_CONSENT_STORAGE_KEY = 'opennews_ai_consent_v1';

export interface AIConsentRecord {
  providerId: AIProviderId;
  grantedAt: string;
  scope: 'summarize-and-qa';
  path: 'direct' | 'server';
  maxChars: number;
}

type ConsentMap = Partial<Record<AIProviderId, AIConsentRecord>>;

function loadMap(storage?: Storage | null): ConsentMap {
  const raw = safeStorageGet<unknown>(AI_CONSENT_STORAGE_KEY, {}, storage ?? undefined);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as ConsentMap;
}

export function getAIConsent(providerId: AIProviderId, storage?: Storage | null): AIConsentRecord | null {
  const rec = loadMap(storage)[providerId];
  if (!rec || typeof rec.grantedAt !== 'string') return null;
  return rec;
}

export function hasAIConsent(providerId: AIProviderId, storage?: Storage | null): boolean {
  if (providerId === 'device') return true;
  return getAIConsent(providerId, storage) !== null;
}

export function listAIConsents(storage?: Storage | null): AIConsentRecord[] {
  return Object.values(loadMap(storage)).filter((r): r is AIConsentRecord => Boolean(r && r.grantedAt));
}

export function grantAIConsent(
  providerId: AIProviderId,
  params: { path?: 'direct' | 'server'; maxChars?: number } = {},
  storage?: Storage | null,
): AIConsentRecord {
  const record: AIConsentRecord = {
    providerId,
    grantedAt: new Date().toISOString(),
    scope: 'summarize-and-qa',
    path: params.path ?? 'direct',
    maxChars: params.maxChars ?? 6000,
  };
  const next: ConsentMap = { ...loadMap(storage), [providerId]: record };
  safeStorageSet(AI_CONSENT_STORAGE_KEY, next, storage ?? undefined);
  return record;
}

export function revokeAIConsent(providerId: AIProviderId, storage?: Storage | null): void {
  const map = { ...loadMap(storage) };
  delete map[providerId];
  safeStorageSet(AI_CONSENT_STORAGE_KEY, map, storage ?? undefined);
}

export function clearAllAIConsents(storage?: Storage | null): void {
  safeStorageRemove(AI_CONSENT_STORAGE_KEY, storage ?? undefined);
}

export function estimatePromptWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
