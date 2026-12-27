import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clearAllAIConsents,
  estimatePromptWords,
  getAIConsent,
  grantAIConsent,
  hasAIConsent,
  listAIConsents,
  revokeAIConsent,
} from './aiConsent.ts';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: key => map.get(key) ?? null,
    key: i => [...map.keys()][i] ?? null,
    removeItem: key => { map.delete(key); },
    setItem: (key, val) => { map.set(key, val); },
  };
}

describe('aiConsent', () => {
  it('blocks cloud providers until consent is explicitly granted and revokes immediately', () => {
    const store = memoryStorage();
    assert.equal(hasAIConsent('device', store), true);
    assert.equal(hasAIConsent('google', store), false);
    assert.equal(getAIConsent('google', store), null);

    const granted = grantAIConsent('google', { path: 'direct', maxChars: 6000 }, store);
    assert.equal(granted.providerId, 'google');
    assert.equal(granted.path, 'direct');
    assert.equal(hasAIConsent('google', store), true);
    assert.equal(hasAIConsent('openai', store), false);
    assert.equal(listAIConsents(store).length, 1);

    revokeAIConsent('google', store);
    assert.equal(hasAIConsent('google', store), false);
    assert.equal(listAIConsents(store).length, 0);
  });

  it('clears all consent records on reset', () => {
    const store = memoryStorage();
    grantAIConsent('google', { path: 'direct' }, store);
    grantAIConsent('openai', { path: 'server' }, store);
    assert.equal(listAIConsents(store).length, 2);

    clearAllAIConsents(store);
    assert.equal(listAIConsents(store).length, 0);
  });

  it('estimates prompt words for pre-send transparency', () => {
    assert.equal(estimatePromptWords(''), 0);
    assert.equal(estimatePromptWords('   '), 0);
    assert.equal(estimatePromptWords('Dies ist ein kurzer Testartikel.'), 5);
  });
});
