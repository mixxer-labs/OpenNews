import fs from 'node:fs';
import path from 'node:path';

/**
 * Zero-dependency unused export scanner (complements knip.json when knip is
 * not installed). Scans runtime value exports under src/ and fails when a
 * completely dead export (never referenced outside or elsewhere inside its
 * declaring file) is found. Internal-only exports are reported for visibility.
 */

const root = process.cwd();

const ENTRY_FILES = new Set([
  'src/main.tsx',
  'src/App.tsx',
  'server.ts',
  'src/workers/feedCompute.worker.ts',
]);

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-pages',
  'android',
  'ios',
  'coverage',
  'test-results',
  'playwright-report',
  '.git',
  '__fixtures__',
]);

function walk(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, predicate, out);
    } else if (entry.isFile() && predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

const isCodeFile = (file) => /\.(?:ts|tsx|mjs|js)$/.test(file);
const isScanSource = (rel) =>
  rel.startsWith('src/') &&
  !rel.includes('.test.') &&
  !rel.includes('/__tests__/') &&
  !rel.endsWith('.d.ts') &&
  !ENTRY_FILES.has(rel);

const allSearchFiles = [
  ...walk(path.join(root, 'src'), isCodeFile),
  ...walk(path.join(root, 'functions'), isCodeFile),
  ...walk(path.join(root, 'scripts'), isCodeFile),
  ...walk(path.join(root, 'e2e'), isCodeFile),
  ...walk(path.join(root, 'apps/website/src'), isCodeFile),
  path.join(root, 'server.ts'),
].filter((file) => fs.existsSync(file));

const fileContents = new Map();
for (const file of allSearchFiles) {
  fileContents.set(path.relative(root, file).replaceAll('\\', '/'), fs.readFileSync(file, 'utf8'));
}

const EXPORT_DECL_RE = /^export\s+(?:async\s+)?(?:function|const|let|class|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm;
const dead = [];
const internalOnly = [];

for (const [rel, content] of fileContents.entries()) {
  if (!isScanSource(rel)) continue;
  const seenInFile = new Set();
  for (const match of content.matchAll(EXPORT_DECL_RE)) {
    const name = match[1];
    if (seenInFile.has(name)) continue;
    seenInFile.add(name);
    const wordRe = new RegExp(`\\b${name}\\b`);
    let usedElsewhere = false;
    for (const [otherRel, otherContent] of fileContents.entries()) {
      if (otherRel === rel) continue;
      if (wordRe.test(otherContent)) {
        usedElsewhere = true;
        break;
      }
    }
    if (usedElsewhere) continue;
    const ownMatches = content.match(new RegExp(`\\b${name}\\b`, 'g')) ?? [];
    if (ownMatches.length <= 1) {
      dead.push({ file: rel, name });
    } else {
      internalOnly.push({ file: rel, name });
    }
  }
}

dead.sort((a, b) => a.file.localeCompare(b.file) || a.name.localeCompare(b.name));

if (dead.length > 0) {
  console.error(`Found ${dead.length} dead export(s):`);
  for (const item of dead) {
    console.error(`  - ${item.file}: ${item.name}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Unused exports check OK: 0 dead exports (${internalOnly.length} internal-only export(s) noted).`);
}
