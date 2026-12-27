import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NewsArticle } from '../../types/news';
import { answerArticleQuestionLocal, extractArticleContextLocal, localNoAiLabel } from './localFallback';

function makeArticle(overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id: 'local-1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#123456',
    title: 'Energiewende und Strompreis',
    summary: 'Der Ausbau der Windkraft schreitet seit 2024 voran. Die Vergütung wird bis Oktober 2027 neu geregelt.',
    paragraphs: [
      'Der Ausbau der Windkraft schreitet seit 2024 deutlich voran.',
      'Bereits zuvor hatten mehrere Bundesländer höhere Ausbauziele beschlossen.',
      'Die neue Vergütung gilt bis Oktober 2027 und umfasst rund 12 Prozent mehr Fördermittel.',
      'Kritiker warnen weiterhin vor Verzögerungen beim Netzausbau im Süden.',
    ],
    link: 'https://example.org/energie',
    category: 'economy',
    publishedAt: '2026-12-27T10:00:00Z',
    readingTimeMin: 3,
    keywords: ['energie', 'windkraft'],
    ...overrides,
  };
}

describe('localFallback (universal smartphone AI without Gemini Nano or cloud key)', () => {
  it('answers single-article questions with a verbatim grounded quote', () => {
    const article = makeArticle();
    const res = answerArticleQuestionLocal(article, 'Bis wann gilt die neue Vergütung?', undefined, 'de');
    assert.ok(res.answer);
    assert.ok(res.quote);
    assert.match(res.quote, /Oktober 2027/);
    assert.equal(res.answer, res.quote);
  });

  it('answers numeric questions with the matching sentence', () => {
    const article = makeArticle();
    const res = answerArticleQuestionLocal(article, 'Wie viel Prozent mehr Fördermittel?', undefined, 'de');
    assert.ok(res.answer?.includes('12 Prozent'));
  });

  it('returns null when the question is not supported by the article', () => {
    const article = makeArticle();
    const res = answerArticleQuestionLocal(article, 'Wie lautet das Ergebnis der Mondmission?', undefined, 'de');
    assert.deepEqual(res, { answer: null, quote: null });
  });

  it('cites the matching source name in multi-source cluster mode', () => {
    const a1 = makeArticle({
      id: 'a1',
      sourceId: 'tagesschau',
      sourceName: 'Tagesschau',
      paragraphs: ['Der Bundestag berät heute über das neue Klimapaket.'],
    });
    const a2 = makeArticle({
      id: 'a2',
      sourceId: 'zeit',
      sourceName: 'ZEIT ONLINE',
      paragraphs: ['Ökonomen schätzen die Investitionen auf insgesamt 45 Milliarden Euro bis 2030.'],
    });
    const res = answerArticleQuestionLocal(a1, 'Wie hoch sind die Investitionen?', [a1, a2], 'de');
    assert.ok(res.answer?.startsWith('[ZEIT ONLINE]'));
    assert.ok(res.quote?.includes('45 Milliarden Euro'));
  });

  it('extracts temporal background sentences for local context', () => {
    const article = makeArticle();
    const bullets = extractArticleContextLocal(article, 'de', 3);
    assert.ok(bullets.length >= 2);
    assert.ok(bullets.some(b => /seit 2024|zuvor|2027/i.test(b)));
  });

  it('provides localized non-AI labels for all supported languages', () => {
    for (const lang of ['de', 'en', 'fr', 'es', 'it', 'pt'] as const) {
      assert.ok(localNoAiLabel(lang).length > 4);
    }
  });
});
