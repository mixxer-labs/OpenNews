#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * Keep the READMEs free of hand-maintained state.
 *
 * Files:
 *   README.md          English, the main README
 *   docs/README.de.md  German mirror
 *
 * Single sources of truth:
 *   version.properties -> versionName / versionCode
 *   CHANGELOG.md       -> newest entry (version, date, first change per section)
 *
 * Run `node scripts/sync-readme.mjs` to rewrite the generated parts,
 * or with `--check` to fail when a README is out of date (CI use).
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const START = '<!-- auto:latest-changes:start -->';
const END = '<!-- auto:latest-changes:end -->';

const TARGETS = [
  {
    file: 'README.md',
    lang: 'en',
    statusHeading: /^## Platform status \(`[^`]+`\)$/m,
    statusHeadingText: name => `## Platform status (\`${name}\`)`,
    footer: /^\*\*OpenNews\*\* · `[^`]+` · .*$/m,
    footerText: (name, month) => `**OpenNews** · \`${name}\` · ${month}`,
    monthLocale: 'en-US',
  },
  {
    file: 'docs/README.de.md',
    lang: 'de',
    statusHeading: /^## Plattform-Status \(`[^`]+`\)$/m,
    statusHeadingText: name => `## Plattform-Status (\`${name}\`)`,
    footer: /^\*\*OpenNews\*\* · `[^`]+` · .*$/m,
    footerText: (name, month) => `**OpenNews** · \`${name}\` · ${month}`,
    monthLocale: 'de-DE',
  },
];

function readVersion() {
  const text = fs.readFileSync(path.join(root, 'version.properties'), 'utf8');
  const name = /^versionName=(.+)$/m.exec(text)?.[1]?.trim();
  const code = /^versionCode=(\d+)$/m.exec(text)?.[1]?.trim();
  if (!name || !code) throw new Error('version.properties lacks versionName/versionCode');
  return { name, code };
}

function changelogEntries() {
  const lines = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').split(/\r?\n/);
  const entries = [];
  let current = null;
  for (const line of lines) {
    const head = /^## \[([^\]]+)\](?: - (\d{4}-\d{2}-\d{2}))?/.exec(line);
    if (head) {
      current = { label: head[1].trim(), date: head[2] ?? '', sections: [] };
      entries.push(current);
      continue;
    }
    if (!current) continue;
    const sub = /^### (.+)$/.exec(line);
    if (sub) {
      current.sections.push({ title: sub[1].trim(), lead: '' });
      continue;
    }
    const item = /^- (.+)$/.exec(line);
    if (!item || current.sections.length === 0) continue;
    const last = current.sections[current.sections.length - 1];
    if (last.lead) continue;
    const bold = /\*\*(.+?)\*\*/.exec(item[1]);
    let lead = (bold ? bold[1] : item[1]).replace(/:\s*$/, '').trim();
    if (lead.length > 90) lead = `${lead.slice(0, 90).replace(/\s\S*$/, '')}…`;
    last.lead = lead;
  }
  return entries;
}

function latestEntry(versionName) {
  const entries = changelogEntries();
  const unreleased = entries.find(e => e.label.toLowerCase() === 'unreleased' && e.sections.length > 0);
  if (unreleased) return { ...unreleased, unreleased: true };
  return entries.find(e => e.label === versionName) ?? entries.find(e => e.label.toLowerCase() !== 'unreleased') ?? null;
}

function changesBlock(entry, lang) {
  if (lang === 'en') {
    // The changelog is written in German; the English README links to it instead of
    // pasting German prose, and points at the German mirror for the detail bullets.
    const meta = entry.unreleased
      ? '**In progress** · [Full changelog](CHANGELOG.md)'
      : [`**${entry.label}**`, entry.date, '[Full changelog](CHANGELOG.md)'].filter(Boolean).join(' · ');
    const detail = entry.unreleased
      ? ''
      : ' · [Details in German](docs/README.de.md#letzte-änderungen)';
    return [START, '### Latest changes', '', meta + detail, END].join('\n');
  }
  const meta = entry.unreleased
    ? `**In Arbeit** · [Vollständiges Changelog](CHANGELOG.md)`
    : [`**${entry.label}**`, entry.date, '[Vollständiges Changelog](CHANGELOG.md)'].filter(Boolean).join(' · ');
  const bullets = entry.sections
    .slice(0, 8)
    .map(section => (section.lead ? `- **${section.title}:** ${section.lead}` : `- ${section.title}`));
  // docs/README.de.md lives one level down, so relative links in the block need "../".
  const block = [START, '### Letzte Änderungen', '', meta, '', ...bullets, END].join('\n');
  return block.replace(/\]\((?!https?:|#|\.\.\/)([^)]+)\)/g, '](../$1)');
}

function sync(text, version, target) {
  let next = text;
  next = next.replace(
    /!\[Version\]\(https:\/\/img\.shields\.io\/badge\/version-[^-]+-/,
    `![Version](https://img.shields.io/badge/version-${version.name}-`,
  );
  next = next.replace(target.statusHeading, target.statusHeadingText(version.name));
  next = next.replace(/`versionCode=\d+`/g, `\`versionCode=${version.code}\``);
  const month = new Date().toLocaleString(target.monthLocale, { month: 'long', year: 'numeric' });
  next = next.replace(target.footer, target.footerText(version.name, month));
  const entry = latestEntry(version.name);
  if (entry) {
    const block = changesBlock(entry, target.lang);
    const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
    next = pattern.test(next)
      ? next.replace(pattern, block)
      : next.replace(/^(## )/m, `${block}\n\n$1`);
  }
  return next;
}

const version = readVersion();
const check = process.argv.includes('--check');
let stale = [];

for (const target of TARGETS) {
  const file = path.join(root, target.file);
  const original = fs.readFileSync(file, 'utf8');
  const updated = sync(original, version, target);
  if (updated === original) continue;
  if (check) {
    stale.push(target.file);
  } else {
    fs.writeFileSync(file, updated);
    console.log(`UPDATED: ${target.file} -> v${version.name} (versionCode=${version.code})`);
  }
}

if (check) {
  if (stale.length > 0) {
    console.error(`${stale.join(', ')} out of date. Run: node scripts/sync-readme.mjs`);
    process.exit(1);
  }
  console.log(`OK: README.md and docs/README.de.md match v${version.name} (versionCode=${version.code}).`);
} else if (stale.length === 0) {
  console.log(`OK: READMEs already current (v${version.name}).`);
}
