import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildObsidianMarkdownExport, parseBookmarkImportHtml } from './bookmarkImport';

describe('parseBookmarkImportHtml', () => {
  it('parses Pocket and browser Netscape HTML bookmarks and skips unsafe URLs', () => {
    const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
      <ul>
        <li><a href="https://www.tagesschau.de/inland/test-101.html" time_added="1735700000">Tagesschau &amp; Bericht</a></li>
        <li><a href="javascript:alert(1)">Evil Link</a></li>
        <li><a href="https://192.168.1.1/secret">Private IP</a></li>
        <li><a href="https://www.tagesschau.de/inland/test-101.html">Duplicate</a></li>
        <li><a href="https://www.zeit.de/digital/article">ZEIT Artikel</a></li>
      </ul>`;
    const items = parseBookmarkImportHtml(html, '2027-01-02T07:00:00.000Z');
    assert.equal(items.length, 2);
    assert.equal(items[0].title, 'Tagesschau & Bericht');
    assert.equal(items[0].sourceName, 'tagesschau.de');
    assert.equal(items[1].sourceName, 'zeit.de');
    assert.ok(items[0].publishedAt.startsWith('2025-'));
  });
});

describe('buildObsidianMarkdownExport', () => {
  it('prepends YAML frontmatter suitable for Obsidian and Logseq', () => {
    const out = buildObsidianMarkdownExport('# Gespeichert\n\n- [Test](https://example.org)', 1, new Date('2027-01-02T07:00:00Z'));
    assert.ok(out.startsWith('---\napp: OpenNews\nexported_at: 2027-01-02\nitems: 1\n'));
    assert.ok(out.includes('# Gespeichert'));
  });
});
