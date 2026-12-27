import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBrowserAISession,
  localAIAvailable,
  setLocalAIPluginForTests,
  summarizeOnAndroid,
  type LocalAIPlugin,
} from './localAI.ts';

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

test('routes German articles on Android Gemini Nano to prompt API and English to summarization API', async () => {
  const calls: string[] = [];
  const mockPlugin: LocalAIPlugin = {
    async status({ feature, language }) {
      if (feature === 'summarize' && language === 'en') return { state: 'available', supported: true };
      if (feature === 'summarize' && language === 'de') return { state: 'unavailable', supported: false };
      if (feature === 'prompt') return { state: 'available', supported: true };
      return { state: 'unavailable', supported: false };
    },
    async availability() { return { supported: true, state: 'available' }; },
    async download() { return { state: 'available' }; },
    async summarize({ text }) {
      calls.push(`summarize:${text.length}`);
      return { summary: 'English Nano bullet.' };
    },
    async generate({ prompt }) {
      calls.push(`generate:${prompt.slice(0, 10)}`);
      return { text: '{"bullets":["Deutscher Kernpunkt"]}' };
    },
    async cancel() { return { cancelled: true }; },
  };

  setLocalAIPluginForTests(mockPlugin, 'android');
  try {
    assert.equal(await localAIAvailable('de'), true);

    const deResult = await summarizeOnAndroid('Ein längerer deutscher Artikeltext '.repeat(20), 'de', 'JSON-Prompt DE');
    assert.equal(deResult.via, 'android-prompt');
    assert.equal(deResult.text, '{"bullets":["Deutscher Kernpunkt"]}');

    const enResult = await summarizeOnAndroid('A longer English article body '.repeat(20), 'en', 'JSON-Prompt EN');
    assert.equal(enResult.via, 'android-summarizer');
    assert.equal(enResult.text, 'English Nano bullet.');
    assert.equal(calls.some(c => c.startsWith('generate:')), true);
    assert.equal(calls.some(c => c.startsWith('summarize:')), true);
  } finally {
    setLocalAIPluginForTests(null, null);
  }
});
