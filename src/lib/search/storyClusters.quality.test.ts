import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type { ArticleCategory, NewsArticle } from '../../types/news.ts';
import { clusterStories } from './storyClusters.ts';

interface BenchmarkItem {
  id: string;
  clusterId: string;
  sourceId: string;
  category: ArticleCategory;
  publishedAt: string;
  title: string;
}

test('clusterStories achieves >= 0.95 pairwise precision and >= 0.75 recall on 200+ German DACH headlines', () => {
  const fixturePath = path.resolve(import.meta.dirname, '__fixtures__', 'clusters-de.json');
  const items = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as BenchmarkItem[];

  assert.ok(items.length >= 200, `Expected >= 200 benchmark headlines, got ${items.length}`);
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

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      const sameTruth = truthById.get(a.id) === truthById.get(b.id);
      const samePred = predById.get(a.id) === predById.get(b.id);

      if (sameTruth && samePred) {
        tp += 1;
      } else if (!sameTruth && samePred) {
        fp += 1;
        falsePositives.push(`${a.id} (${a.title}) <-> ${b.id} (${b.title})`);
      } else if (sameTruth && !samePred) {
        fn += 1;
        falseNegatives.push(`${a.id} (${a.title}) <-> ${b.id} (${b.title})`);
      }
    }
  }

  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);

  console.log(
    `[S4 benchmark] items=${items.length} clusters=${clusters.length} tp=${tp} fp=${fp} fn=${fn} precision=${precision.toFixed(4)} recall=${recall.toFixed(4)}`,
  );
  if (falsePositives.length) {
    console.log('[S4 FP]', falsePositives.slice(0, 10));
  }
  if (falseNegatives.length) {
    console.log('[S4 FN]', falseNegatives.slice(0, 10));
  }

  assert.ok(
    precision >= 0.95,
    `Expected pairwise precision >= 0.95, got ${precision.toFixed(4)} (FP=${fp})`,
  );
  assert.ok(
    recall >= 0.75,
    `Expected pairwise recall >= 0.75, got ${recall.toFixed(4)} (FN=${fn})`,
  );
});
