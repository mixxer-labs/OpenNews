import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clearAIFeedbackLog, getAIFeedbackLog, reportAIIssue } from './aiFeedback.ts';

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

describe('aiFeedback (local only)', () => {
  it('stores and clears local issue reports without touching network', () => {
    const store = memoryStorage();
    const rec = reportAIIssue(
      {
        articleId: 'art-1',
        feature: 'summary',
        providerLabel: 'Gemini Nano',
        note: '  Datum stimmt nicht.  ',
      },
      store,
    );
    assert.ok(rec.id.startsWith('fb-'));
    assert.equal(rec.note, 'Datum stimmt nicht.');
    assert.equal(getAIFeedbackLog(store).length, 1);

    clearAIFeedbackLog(store);
    assert.equal(getAIFeedbackLog(store).length, 0);
  });
});
