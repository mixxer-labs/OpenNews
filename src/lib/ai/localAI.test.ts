import assert from 'node:assert/strict';
import test from 'node:test';
import { createBrowserAISession, localAIAvailable } from './localAI.ts';

test('passes expected input/output languages to Chrome LanguageModel availability and create', async () => {
  const g = globalThis as typeof globalThis & { LanguageModel?: unknown };
  const previous = g.LanguageModel;
  const availabilityCalls: unknown[] = [];
  const createCalls: unknown[] = [];

  g.LanguageModel = {
    async availability(options?: unknown) {
      availabilityCalls.push(options);
      return 'available';
    },
    async create(options?: unknown) {
      createCalls.push(options);
      return { prompt: async () => 'ok', destroy: () => {} };
    },
  };

  try {
    const ok = await localAIAvailable('de');
    assert.equal(ok, true);
    assert.deepEqual(availabilityCalls[0], {
      expectedInputs: [{ type: 'text', languages: ['de'] }],
      expectedOutputs: [{ type: 'text', languages: ['de'] }],
    });

    await createBrowserAISession('fr');
    assert.deepEqual(createCalls[0], {
      expectedInputs: [{ type: 'text', languages: ['fr'] }],
      expectedOutputs: [{ type: 'text', languages: ['fr'] }],
    });
  } finally {
    g.LanguageModel = previous;
  }
});

test('falls back cleanly when older Chrome LanguageModel rejects language options', async () => {
  const g = globalThis as typeof globalThis & { LanguageModel?: unknown };
  const previous = g.LanguageModel;
  let availCount = 0;
  let createCount = 0;

  g.LanguageModel = {
    async availability(options?: unknown) {
      availCount++;
      if (options !== undefined) throw new TypeError('Unexpected options');
      return 'available';
    },
    async create(options?: unknown) {
      createCount++;
      if (options !== undefined) throw new TypeError('Unexpected options');
      return { prompt: async () => 'fallback', destroy: () => {} };
    },
  };

  try {
    assert.equal(await localAIAvailable('en'), true);
    assert.equal(availCount, 2);
    const session = await createBrowserAISession('en');
    assert.equal(await session.prompt('test'), 'fallback');
    assert.equal(createCount, 2);
  } finally {
    g.LanguageModel = previous;
  }
});
