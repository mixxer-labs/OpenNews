import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { NewsArticle } from '../../types/news.ts';
import { pickMostNeutralReport, scoreHeadlineNeutrality } from './honestHeadline.ts';

function makeArticle(id: string, title: string, opts: { paywalled?: boolean; publishedAt?: string } = {}): NewsArticle {
  return {
    id,
    sourceId: id,
    sourceName: id.toUpperCase(),
    sourceShortCode: id.slice(0, 2).toUpperCase(),
    sourceColor: '#2563EB',
    title,
    summary: '',
    paragraphs: [],
    link: `https://${id}.de/article`,
    category: 'politics',
    publishedAt: opts.publishedAt ?? '2026-12-27T10:00:00.000Z',
    readingTimeMin: 2,
    keywords: [],
    isPaywalled: opts.paywalled,
  };
}

describe('honestHeadline', () => {
  it('scores neutral factual headlines higher than clickbait, caps, questions, and hype', () => {
    const neutral = scoreHeadlineNeutrality('EZB senkt Leitzins in der EU um 0,25 Prozentpunkte');
    const question = scoreHeadlineNeutrality('Senkt die EZB jetzt den Leitzins?');
    const caps = scoreHeadlineNeutrality('SCHOCK: EZB senkt Zinsen WAHNSINN!');
    const teaser = scoreHeadlineNeutrality('Das glaubst du nie: Was die EZB jetzt plant');

    assert.ok(neutral > question, `expected neutral (${neutral}) > question (${question})`);
    assert.ok(question > caps, `expected question (${question}) > caps (${caps})`);
    assert.ok(neutral > teaser, `expected neutral (${neutral}) > teaser (${teaser})`);
  });

  it('does not penalize legitimate acronyms like EU, EZB, NATO, SPD, CDU, ARD, ZDF, ORF, SRF', () => {
    const score = scoreHeadlineNeutrality('EU und NATO beraten mit SPD, CDU und EZB über Haushalt');
    assert.equal(score, 100);
  });

  it('picks the most neutral existing report verbatim and breaks ties by free-to-read then newest', () => {
    const clickbait = makeArticle('cb', 'SCHOCK! Das glaubst du nie zum Haushalt?!', { publishedAt: '2026-12-27T12:00:00.000Z' });
    const neutralPaywalled = makeArticle('pw', 'Bundestag beschließt Bundeshaushalt 2027', { paywalled: true, publishedAt: '2026-12-27T11:30:00.000Z' });
    const neutralFree = makeArticle('free', 'Bundestag beschließt Bundeshaushalt 2027', { paywalled: false, publishedAt: '2026-12-27T11:00:00.000Z' });

    const picked = pickMostNeutralReport([clickbait, neutralPaywalled, neutralFree]);
    assert.equal(picked.id, 'free');
    assert.equal(picked.title, neutralFree.title, 'must never rewrite headline');
    assert.equal(picked.sourceId, 'free', 'original source must stay attached');
  });
});
