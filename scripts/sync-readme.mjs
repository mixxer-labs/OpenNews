#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * Keep README.md free of hand-maintained state.
 *
 * Single sources of truth:
 *   version.properties -> versionName / versionCode
 *   CHANGELOG.md       -> newest entry (version, date, first change per section)
 *
 * Run `node scripts/sync-readme.mjs` to rewrite the generated parts,
 * or with `--check` to fail when the README is out of date (CI use).
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const readmePath = path.join(root, 'README.md');
const START = '<!-- auto:latest-changes:start -->';
const END = '<!-- auto:latest-changes:end -->';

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

function changesBlock(entry) {
  const meta = entry.unreleased
    ? `**In Arbeit** · [Vollständiges Changelog](CHANGELOG.md)`
    : [`**${entry.label}**`, entry.date, '[Vollständiges Changelog](CHANGELOG.md)'].filter(Boolean).join(' · ');
  const bullets = entry.sections
    .slice(0, 8)
    .map(section => (section.lead ? `- **${section.title}:** ${section.lead}` : `- ${section.title}`));
  return [START, '### Letzte Änderungen', '', meta, '', ...bullets, END].join('\n');
}

function sync(text, version) {
  let next = text;
  next = next.replace(
    /!\[Version\]\(https:\/\/img\.shields\.io\/badge\/version-[^-]+-/,
    `![Version](https://img.shields.io/badge/version-${version.name}-`,
  );
  next = next.replace(/^## Plattform-Status \(`[^`]+`\)$/m, `## Plattform-Status (\`${version.name}\`)`);
  next = next.replace(/`versionCode=\d+`/g, `\`versionCode=${version.code}\``);
  next = next.replace(
    /^\*\*OpenNews\*\* · `[^`]+` · .*$/m,
    `**OpenNews** · \`${version.name}\` · ${new Date().toLocaleString('de-DE', { month: 'long', year: 'numeric' })}`,
  );
  const entry = latestEntry(version.name);
  if (entry) {
    const block = changesBlock(entry);
    const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
    next = pattern.test(next)
      ? next.replace(pattern, block)
      : next.replace(/^(## )/m, `${block}\n\n$1`);
  }
  return next;
}

const version = readVersion();
const original = fs.readFileSync(readmePath, 'utf8');
const updated = sync(original, version);

if (process.argv.includes('--check')) {
  if (updated !== original) {
    console.error('README.md is out of date. Run: node scripts/sync-readme.mjs');
    process.exit(1);
  }
  console.log(`OK: README.md matches v${version.name} (versionCode=${version.code}).`);
} else if (updated !== original) {
  fs.writeFileSync(readmePath, updated);
  console.log(`UPDATED: README.md -> v${version.name} (versionCode=${version.code})`);
} else {
  console.log(`OK: README.md already current (v${version.name}).`);
}
