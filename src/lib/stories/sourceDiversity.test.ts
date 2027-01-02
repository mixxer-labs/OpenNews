import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { analyzeStoryDiversity } from './sourceDiversity';

describe('analyzeStoryDiversity', () => {
  it('returns null when fewer than 3 unique sources cover a story', () => {
    assert.equal(analyzeStoryDiversity([{ sourceId: 'tagesschau' }, { sourceId: 'zdfheute' }], 'de'), null);
    assert.equal(
      analyzeStoryDiversity([{ sourceId: 'tagesschau' }, { sourceId: 'tagesschau' }, { sourceId: 'zdfheute' }], 'de'),
      null,
    );
  });

  it('classifies balanced coverage across public, private, and international sources', () => {
    const result = analyzeStoryDiversity(
      [{ sourceId: 'tagesschau' }, { sourceId: 'zeit' }, { sourceId: 'guardian' }],
      'de',
    );
    assert.equal(result?.kind, 'balanced');
    assert.equal(result?.label, 'Breiter Mix');
  });

  it('flags stories covered exclusively by domestic public broadcasters', () => {
    const result = analyzeStoryDiversity(
      [{ sourceId: 'tagesschau' }, { sourceId: 'zdfheute' }, { sourceId: 'deutschlandfunk' }],
      'de',
    );
    assert.equal(result?.kind, 'public-only');
    assert.equal(result?.label, 'Nur ÖRR');
  });

  it('flags stories covered exclusively by international outlets', () => {
    const result = analyzeStoryDiversity(
      [{ sourceId: 'bbc-world' }, { sourceId: 'guardian' }, { sourceId: 'npr' }],
      'en',
    );
    assert.equal(result?.kind, 'international-only');
    assert.equal(result?.label, 'International only');
  });
});
