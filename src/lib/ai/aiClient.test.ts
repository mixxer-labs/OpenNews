import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news';
import {
  analyzeArticleLocal,
  askArticleQuestion,
  buildSummaryPrompt,
  createArticleContext,
  DEFAULT_AI_CONFIG,
  formatAIError,
  migrateAIConfig,
  summarizeMediaTranscript,
} from './aiClient';
import { getSummaryStyleLabel } from './summaryStyles';

const SAMPLE_ARTICLE: NewsArticle = {
  id: 'art-1',
  sourceId: 'src-1',
  sourceName: 'TestQuelle',
  sourceShortCode: 'TQ',
  sourceColor: '#111111',
  title: 'Solarstrom erreicht neuen Rekord in Deutschland',
  summary: 'Erneuerbare Energien deckten im Juni mehr als zwei Drittel des Strombedarfs.',
  paragraphs: [
    'Erneuerbare Energien deckten im Juni mehr als zwei Drittel des gesamten Strombedarfs in Deutschland.',
    'Besonders die Photovoltaik legte dank zahlreicher neuer Dachanlagen deutlich zu.',
    'Netzbetreiber weisen darauf hin, dass Speicher und regionale Leitungen weiter ausgebaut werden müssen.',
    'Nach Angaben der Bundesnetzagentur sank der durchschnittliche Börsenstrompreis um zwölf Prozent.',
  ],
  link: 'https://example.org/solar',
  category: 'science',
  publishedAt: '2026-12-29T10:00:00.000Z',
  readingTimeMin: 3,
  keywords: ['solar', 'strom'],
};

test('migrateAIConfig drops retired cloud providers, api keys, and custom endpoints', () => {
  const migrated = migrateAIConfig({
    provider: 'openai',
    apiKey: 'sk-legacy-secret',
    customEndpoint: 'https://example.org/v1/chat/completions',
    model: 'gpt-6-luna',
    mode: 'best-quality',
    autoSummarize: false,
  });
  assert.deepEqual(migrated, {
    provider: 'device',
    model: 'local',
    autoSummarize: false,
    mode: 'auto-private',
  });
  assert.equal(migrateAIConfig({ mode: 'off' }).mode, 'off');
});

test('analyzeArticleLocal falls back cleanly to local extractive summary without network calls', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Network must never be called for local AI summaries');
  };
  try {
    const result = await analyzeArticleLocal(SAMPLE_ARTICLE, DEFAULT_AI_CONFIG, 'de', undefined, 'de');
    assert.equal(result.mode, 'local');
    assert.ok(result.bullets.length > 0);
    assert.equal(result.provenance?.where, 'device');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('local QA, context, transcript summary, and error formatting work offline', async () => {
  const prompt = buildSummaryPrompt(SAMPLE_ARTICLE, 'highlights', 'de');
  assert.ok(prompt.includes('Solarstrom'));

  const answer = await askArticleQuestion(SAMPLE_ARTICLE, DEFAULT_AI_CONFIG, 'Was sank um zwölf Prozent?', undefined, 'de');
  assert.ok(answer.quote);

  const context = await createArticleContext(SAMPLE_ARTICLE, DEFAULT_AI_CONFIG, 'de');
  assert.ok(Array.isArray(context));

  const transcript = await summarizeMediaTranscript(SAMPLE_ARTICLE, SAMPLE_ARTICLE.paragraphs.join(' '), DEFAULT_AI_CONFIG, 'de');
  assert.ok(transcript.length > 0);

  assert.match(formatAIError('ai_wifi_required', 'de'), /WLAN/);
  assert.equal(getSummaryStyleLabel('highlights', 'de'), 'Kernaussagen');
  assert.equal(getSummaryStyleLabel('highlights', 'en'), 'Key points');
  assert.equal(getSummaryStyleLabel('five-w', 'fr'), '5 questions');
  assert.equal(getSummaryStyleLabel('plain', 'es'), 'Lenguaje sencillo');
});
