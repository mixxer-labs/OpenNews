import assert from 'node:assert/strict';
import test from 'node:test';
import {
  migrateCategoryWeightMap,
  resolveArticleCategoryId,
  resolveCategoryId,
  resolveHomeTab,
} from './idMigrations.ts';

test('resolveHomeTab maps legacy German labels and canonical IDs', () => {
  assert.equal(resolveHomeTab('today'), 'today');
  assert.equal(resolveHomeTab('for-you'), 'for-you');
  assert.equal(resolveHomeTab('latest'), 'latest');
  assert.equal(resolveHomeTab('Heute'), 'today');
  assert.equal(resolveHomeTab('Für dich'), 'for-you');
  assert.equal(resolveHomeTab('Neueste'), 'latest');
  assert.equal(resolveHomeTab('Alle'), 'latest');
  assert.equal(resolveHomeTab('unknown'), 'today');
  assert.equal(resolveHomeTab(undefined), 'today');
});

test('resolveCategoryId maps all 10 legacy German categories and canonical IDs', () => {
  const cases: Array<[string, string]> = [
    ['Alle', 'all'],
    ['all', 'all'],
    ['Für dich', 'for-you'],
    ['for-you', 'for-you'],
    ['Politik', 'politics'],
    ['politics', 'politics'],
    ['Wirtschaft', 'economy'],
    ['economy', 'economy'],
    ['Technologie', 'technology'],
    ['technology', 'technology'],
    ['Wissenschaft', 'science'],
    ['science', 'science'],
    ['Europa', 'europe'],
    ['europe', 'europe'],
    ['Gesellschaft', 'society'],
    ['society', 'society'],
    ['Kultur', 'culture'],
    ['culture', 'culture'],
    ['Sport', 'sport'],
    ['sport', 'sport'],
  ];
  for (const [input, expected] of cases) {
    assert.equal(resolveCategoryId(input), expected, input);
  }
  assert.equal(resolveCategoryId('unknown-cat'), undefined);
  assert.equal(resolveCategoryId(null), undefined);
});

test('resolveArticleCategoryId rejects meta categories and falls back cleanly', () => {
  assert.equal(resolveArticleCategoryId('Politik'), 'politics');
  assert.equal(resolveArticleCategoryId('politics'), 'politics');
  assert.equal(resolveArticleCategoryId('Alle'), 'society');
  assert.equal(resolveArticleCategoryId('Für dich'), 'society');
  assert.equal(resolveArticleCategoryId('all'), 'society');
  assert.equal(resolveArticleCategoryId('for-you'), 'society');
  assert.equal(resolveArticleCategoryId('invalid', 'economy'), 'economy');
});

test('migrateCategoryWeightMap converts legacy keys and merges duplicates deterministically', () => {
  const migrated = migrateCategoryWeightMap({
    Politik: 1.5,
    politics: 2.0,
    Wirtschaft: 0.8,
    Technologie: 3,
    unknown: 0.5,
  });
  assert.deepEqual(migrated, {
    politics: 2.0,
    economy: 0.8,
    technology: 3,
    unknown: 0.5,
  });

  const migratedSum = migrateCategoryWeightMap(
    { Politik: 10, politics: 15, Europa: 5 },
    'sum',
  );
  assert.deepEqual(migratedSum, {
    politics: 25,
    europe: 5,
  });
});
