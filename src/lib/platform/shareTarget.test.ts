import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSharedReadingListArticle,
  parseShareTargetParams,
  stripTrackingParams,
} from './shareTarget';

test('stripTrackingParams removes known tracking parameters and keeps meaningful ones', () => {
  const cleaned = stripTrackingParams(
    'https://www.tagesschau.de/inland/test-100.html?utm_source=x&utm_medium=social&fbclid=123&gclid=456&mc_cid=7&mc_eid=8&ref=home&igshid=9&si=abc&page=2',
  );
  assert.equal(cleaned, 'https://www.tagesschau.de/inland/test-100.html?page=2');
});

test('parseShareTargetParams extracts safe URLs from share_url or share_text', () => {
  const fromUrl = parseShareTargetParams('?share_title=Hallo&share_url=https%3A%2F%2Fexample.org%2Fa%3Futm_source%3Dapp');
  assert.deepEqual(fromUrl, { url: 'https://example.org/a', title: 'Hallo' });

  const fromText = parseShareTargetParams('?share_text=Lies+das+hier+https%3A%2F%2Fexample.org%2Fb%3Ffbclid%3D1');
  assert.deepEqual(fromText, { url: 'https://example.org/b' });
});

test('parseShareTargetParams rejects unsafe schemes, credentials, and private/loopback hosts', () => {
  assert.equal(parseShareTargetParams('?share_url=javascript%3Aalert(1)'), null);
  assert.equal(parseShareTargetParams('?share_url=http%3A%2F%2F127.0.0.1%2Fadmin'), null);
  assert.equal(parseShareTargetParams('?share_url=http%3A%2F%2Flocalhost%3A3000%2F'), null);
  assert.equal(parseShareTargetParams('?share_url=https%3A%2F%2Fuser%3Apass%40example.org%2F'), null);
  assert.equal(parseShareTargetParams('?share_text=keine+url+hier'), null);
});

test('createSharedReadingListArticle builds a clean deterministic reading list item', () => {
  const article = createSharedReadingListArticle(
    { url: 'https://www.tagesschau.de/inland/demo-100.html', title: 'Demo-Artikel' },
    '2026-12-27T10:00:00Z',
  );
  assert.equal(article.title, 'Demo-Artikel');
  assert.equal(article.link, 'https://www.tagesschau.de/inland/demo-100.html');
  assert.equal(article.sourceName, 'www.tagesschau.de');
  assert.equal(article.publishedAt, '2026-12-27T10:00:00Z');
  assert.ok(article.id.startsWith('shared-'));
});
