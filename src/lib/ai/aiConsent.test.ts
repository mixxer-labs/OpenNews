import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AI_CONSENT_STORAGE_KEY, clearAllAIConsents } from './aiConsent.ts';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear() { data.clear(); },
    getItem(k: string) { return data.get(k) ?? null; },
    key(i: number) { return [...data.keys()][i] ?? null; },
    removeItem(k: string) { data.delete(k); },
    setItem(k: string, v: string) { data.set(k, v); },
  };
}

describe('legacy AI consent cleanup', () => {
  it('purges pre-0.8.0 cloud consent entries cleanly', () => {
    const store = memoryStorage();
    store.setItem(AI_CONSENT_STORAGE_KEY, JSON.stringify({ google: { grantedAt: '2026-01-01T00:00:00Z' } }));
    clearAllAIConsents(store);
    assert.equal(store.getItem(AI_CONSENT_STORAGE_KEY), null);
  });
});
