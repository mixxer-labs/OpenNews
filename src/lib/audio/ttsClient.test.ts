import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TTS_CONFIG,
  getTTSSampleText,
  migrateTTSConfig,
  normalizeTTSConfig,
  splitSpeechChunks,
} from './ttsClient';

test('migrateTTSConfig and normalizeTTSConfig force local system voice and drop cloud settings', () => {
  const legacy = {
    provider: 'openai',
    apiKey: 'sk-secret',
    customEndpoint: 'https://tts.example.org',
    model: 'gpt-audio-1.5',
    voice: 'sage',
    scenarios: {
      article: { speed: 1.2 },
      briefing: { speed: 5 },
      focus: { speed: 0.2 },
    },
  } as unknown as Parameters<typeof migrateTTSConfig>[0];

  const result = migrateTTSConfig(legacy);
  assert.equal(result.provider, 'system');
  assert.equal(result.model, 'system');
  assert.equal(result.voice, 'default');
  assert.equal(result.scenarios.article.speed, 1.2);
  assert.equal(result.scenarios.briefing.speed, 1.6);
  assert.equal(result.scenarios.focus.speed, 0.75);
  assert.equal('apiKey' in result, false);
  assert.equal('customEndpoint' in result, false);
  assert.deepEqual(normalizeTTSConfig(null), DEFAULT_TTS_CONFIG);
});

test('splitSpeechChunks breaks long text cleanly under maxLen', () => {
  const longText = 'Erster Satz mit ein paar Wörtern. '.repeat(20);
  const chunks = splitSpeechChunks(longText, 120);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 120);
  }
});

test('getTTSSampleText returns localized samples for all 6 languages', () => {
  for (const lang of ['de', 'en', 'fr', 'es', 'it', 'pt'] as const) {
    assert.ok(getTTSSampleText(lang, 'article').length > 10);
    assert.ok(getTTSSampleText(lang, 'briefing').length > 10);
    assert.ok(getTTSSampleText(lang, 'focus').length > 10);
  }
});
