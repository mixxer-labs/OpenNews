import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPECTED_LICENSE, findMalformedMitIds } from './licenseConsistency.mjs';

test('findMalformedMitIds flags MIT with a version suffix', () => {
  assert.equal(findMalformedMitIds('Open Source (MIT-3.0-or-later) · free').length, 1);
  assert.equal(findMalformedMitIds('Open Source (MIT)').length, 0);
  assert.equal(findMalformedMitIds('no license here').length, 0);
});

test('expected license identifier is the canonical one', () => {
  assert.equal(EXPECTED_LICENSE, 'MIT');
});
