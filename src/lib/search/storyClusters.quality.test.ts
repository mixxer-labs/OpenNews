import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type { ArticleCategory, NewsArticle } from '../../types/news.ts';
import { clusterStories } from './storyClusters.ts';

interface BenchmarkItem {
  id: string;
  clusterId: string;
  edgeCase?: 'person-fp' | 'entity-fp' | 'wire-dpa' | 'wire-apa' | 'wire-sda' | 'live-ticker' | 'cross-lingual';
  sourceId: string;
  category: ArticleCategory;
  publishedAt: string;
  title: string;
}

test('clusterStories achieves >= 0.99 pairwise precision and >= 0.963 recall on expanded DACH + wire + ticker + DE/EN benchmark', () => {
  const fixturePath = path.resolve(import.meta.dirname, '__fixtures__', 'clusters-de.json');
  const items = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as BenchmarkItem[];

  assert.ok(items.length >= 260, `Expected >= 260 benchmark headlines, got ${items.length}`);
  assert.equal(new Set(items.map(i => i.id)).size, items.length, 'Benchmark IDs must be unique');

  const articles: NewsArticle[] = items.map(item => ({
    id: item.id,
    sourceId: item.sourceId,
    sourceName: item.sourceId,
    sourceShortCode: item.sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#000000',
    title: item.title,
    summary: '',
    paragraphs: [],
    link: `https://example.org/${item.id}`,
    category: item.category,
    publishedAt: item.publishedAt,
    readingTimeMin: 2,
    keywords: [],
  }));

  const truthById = new Map<string, string>(items.map(i => [i.id, i.clusterId]));
  const clusters = clusterStories(articles);
  const predById = new Map<string, number>();
  clusters.forEach((group, idx) => {
    for (const report of group.reports) {
      predById.set(report.id, idx);
    }
  });

  let tp = 0;
  let fp = 0;
  let fn = 0;
  const falsePositives: string[] = [];
  const falseNegatives: string[] = [];
  const byEdgeCase = new Map<string, { tp: number; fp: number; fn: number }>();

  const bump = (key: string, field: 'tp' | 'fp' | 'fn') => {
    const stat = byEdgeCase.get(key) ?? { tp: 0, fp: 0, fn: 0 };
    stat[field] += 1;
    byEdgeCase.set(key, stat);
  };

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      const sameTruth = truthById.get(a.id) === truthById.get(b.id);
      const samePred = predById.get(a.id) === predById.get(b.id);
      const edgeKey = a.edgeCase && a.edgeCase === b.edgeCase ? a.edgeCase : '';

      if (sameTruth && samePred) {
        tp += 1;
        if (edgeKey) bump(edgeKey, 'tp');
      } else if (!sameTruth && samePred) {
        fp += 1;
        if (edgeKey) bump(edgeKey, 'fp');
        falsePositives.push(`${a.id} (${a.title}) <-> ${b.id} (${b.title})`);
      } else if (sameTruth && !samePred) {
        fn += 1;
        if (edgeKey) bump(edgeKey, 'fn');
        falseNegatives.push(`${a.id} (${a.title}) <-> ${b.id} (${b.title})`);
      }
    }
  }

  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);

  console.log(
    `[S4 benchmark] items=${items.length} clusters=${clusters.length} tp=${tp} fp=${fp} fn=${fn} precision=${precision.toFixed(4)} recall=${recall.toFixed(4)}`,
  );
  for (const [edge, stat] of [...byEdgeCase.entries()].sort()) {
    console.log(`[S4 edge:${edge}] tp=${stat.tp} fp=${stat.fp} fn=${stat.fn}`);
  }
  if (falsePositives.length) {
    console.log('[S4 FP]', falsePositives.slice(0, 15));
  }
  if (falseNegatives.length) {
    console.log('[S4 FN]', falseNegatives.slice(0, 20));
  }

  assert.ok(
    precision >= 0.99,
    `Expected pairwise precision >= 0.99, got ${precision.toFixed(4)} (FP=${fp})`,
  );
  assert.ok(
    recall >= 0.963,
    `Expected pairwise recall >= 0.963, got ${recall.toFixed(4)} (FN=${fn})`,
  );
});
