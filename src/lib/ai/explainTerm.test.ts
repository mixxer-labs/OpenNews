import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { explainTermExtractive, verifyTermExplanation } from './explainTerm.ts';

describe('explainTerm grounding', () => {
  const articleText = 'Der Strompreis sank dank der Merit-Order-Regel, bei der das teuerste benötigte Kraftwerk den Preis bestimmt.';

  it('accepts an explanation only with a verbatim quote from the article', () => {
    const ok = verifyTermExplanation(
      JSON.stringify({
        answer: 'Regel, wonach das teuerste benötigte Kraftwerk den Strompreis setzt.',
        quote: 'bei der das teuerste benötigte Kraftwerk den Preis bestimmt',
      }),
      articleText,
      'de',
    );
    assert.equal(ok.found, true);
    assert.ok(ok.explanation);
    assert.ok(ok.quote);
  });

  it('rejects uncited or hallucinated AI explanations', () => {
    const hallucinated = verifyTermExplanation(
      JSON.stringify({
        answer: 'Eine erfundene EU-Steuer aus dem Jahr 1990.',
        quote: 'eine erfundene EU-Steuer',
      }),
      articleText,
      'de',
    );
    assert.equal(hallucinated.found, false);
    assert.equal(hallucinated.explanation, null);
    assert.equal(hallucinated.notFoundLabel, 'Im Text nicht erklärt');
  });

  it('returns explicit not-explained message when model returns null', () => {
    const missing = verifyTermExplanation('{"answer":null,"quote":null}', articleText, 'de');
    assert.equal(missing.found, false);
    assert.equal(missing.notFoundLabel, 'Im Text nicht erklärt');
  });

  it('supports deterministic extractive lookup without AI', () => {
    const hit = explainTermExtractive(articleText, 'Merit-Order', 'de');
    assert.equal(hit.found, true);
    assert.match(hit.quote ?? '', /Merit-Order/);

    const miss = explainTermExtractive(articleText, 'Quantencomputer', 'de');
    assert.equal(miss.found, false);
    assert.equal(miss.notFoundLabel, 'Im Text nicht erklärt');
  });
});
