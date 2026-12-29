import { safeStorageRemove } from '../storage/storage';

export const AI_CONSENT_STORAGE_KEY = 'opennews_ai_consent_v1';

/**
 * Legacy helper retained so privacy resets and migrations can purge any
 * pre-0.8.0 cloud consent entries. OpenNews 0.8.0+ runs strictly on-device.
 */
export function clearAllAIConsents(storage?: Storage | null): void {
  safeStorageRemove(AI_CONSENT_STORAGE_KEY, storage ?? undefined);
}
