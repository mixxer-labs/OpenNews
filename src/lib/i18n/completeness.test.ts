import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { getDiscoverCopy } from './discoverCopy.ts';
import { DE } from './locales/de.ts';
import { EN } from './locales/en.ts';
import { ES } from './locales/es.ts';
import { FR } from './locales/fr.ts';
import { IT } from './locales/it.ts';
import { PT } from './locales/pt.ts';
import { getMediaCopy } from './mediaCopy.ts';
import { getReaderCopy } from './readerCopy.ts';
import { getAndroidAutoCopy, getSettingsCopy } from './settingsCopy.ts';
import { getStoryCopy } from '../stories/storyCopy.ts';
import type { AppLanguage } from '../../types/news.ts';

const ALL_LANGS: readonly AppLanguage[] = ['de', 'en', 'fr', 'es', 'it', 'pt'];
const LOCALES: Record<AppLanguage, Record<string, string>> = {
  de: DE,
  en: EN,
  fr: FR,
  es: ES,
  it: IT,
  pt: PT,
};

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full);
    }
  }
  return out;
}

describe('i18n completeness across 6 languages', () => {
  it('keeps identical non-empty key sets across de, en, fr, es, it, and pt locales', () => {
    const referenceKeys = Object.keys(DE).sort();
    for (const lang of ALL_LANGS) {
      const dict = LOCALES[lang];
      const keys = Object.keys(dict).sort();
      assert.deepEqual(keys, referenceKeys, `Locale "${lang}" key mismatch against de`);
      for (const [key, value] of Object.entries(dict)) {
        assert.equal(typeof value, 'string', `${lang}.${key} must be a string`);
        assert.ok(value.trim().length > 0, `${lang}.${key} must not be empty`);
      }
    }
  });

  it('keeps all feature copy maps complete and non-empty across all 6 languages', () => {
    const copyGetters = [
      ['discoverCopy', getDiscoverCopy],
      ['mediaCopy', getMediaCopy],
      ['readerCopy', getReaderCopy],
      ['settingsCopy', getSettingsCopy],
      ['androidAutoCopy', getAndroidAutoCopy],
      ['storyCopy', getStoryCopy],
    ] as const;

    for (const [name, getter] of copyGetters) {
      const referenceKeys = Object.keys(getter('de')).sort();
      for (const lang of ALL_LANGS) {
        const obj = getter(lang) as unknown as Record<string, unknown>;
        assert.deepEqual(Object.keys(obj).sort(), referenceKeys, `${name}(${lang}) key mismatch`);
        for (const [key, value] of Object.entries(obj)) {
          if (typeof value === 'string') {
            assert.ok(value.trim().length > 0, `${name}(${lang}).${key} must not be empty`);
          }
        }
      }
    }
  });

  it('forbids 2-language German-only UI ternaries in src/App.tsx and src/components/', () => {
    const root = process.cwd();
    const targets = [
      path.join(root, 'src/App.tsx'),
      ...collectFiles(path.join(root, 'src/components')),
    ];
    const offending: string[] = [];
    const pattern = /\b(?:lang|activeLanguage)\s*===\s*['"]de['"]\s*\?/;
    for (const file of targets) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (pattern.test(line)) {
          offending.push(`${path.relative(root, file)}:${idx + 1}: ${line.trim()}`);
        }
      });
    }
    assert.deepEqual(
      offending,
      [],
      `Found 2-language ternaries:\n${offending.join('\n')}`,
    );
  });
});
