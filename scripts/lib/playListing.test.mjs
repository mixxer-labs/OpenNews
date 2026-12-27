import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { findStoreScreenshots, listingMatches, parseStoreListing } from './playListing.mjs';

test('parses DE/EN store texts from the real listing doc', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const markdown = fs.readFileSync(path.join(root, 'docs/store/play-store-listing.md'), 'utf8');
  const listing = parseStoreListing(markdown);
  assert.equal(listing['de-DE'].title, 'OpenNews');
  assert.equal(listing['en-US'].title, 'OpenNews');
  assert.match(listing['de-DE'].shortDescription, /Nachrichten aus deinen Quellen/);
  assert.match(listing['de-DE'].fullDescription, /Open Source \(AGPL-3\.0-or-later\)/);
  assert.match(listing['en-US'].fullDescription, /open source \(AGPL-3\.0-or-later\)/);
  assert.ok([...listing['de-DE'].fullDescription].length <= 4000);
});

test('listingMatches compares short and full description', () => {
  const desired = { shortDescription: 'a', fullDescription: 'b' };
  assert.equal(listingMatches({ ...desired }, desired), true);
  assert.equal(listingMatches({ shortDescription: 'x', fullDescription: 'b' }, desired), false);
  assert.equal(listingMatches(undefined, desired), false);
});

test('findStoreScreenshots returns sorted PNG files per locale', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opennews-shots-'));
  try {
    const deDir = path.join(tmp, 'docs/store/assets/screenshots/de-DE');
    fs.mkdirSync(deDir, { recursive: true });
    fs.writeFileSync(path.join(deDir, '02-b.png'), 'b');
    fs.writeFileSync(path.join(deDir, '01-a.png'), 'a');
    fs.writeFileSync(path.join(deDir, 'ignore.txt'), 'x');
    const found = findStoreScreenshots(tmp, ['de-DE', 'en-US']);
    assert.deepEqual(found['de-DE'].map(p => path.basename(p)), ['01-a.png', '02-b.png']);
    assert.deepEqual(found['en-US'], []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
