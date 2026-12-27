import type { NewsArticle } from '../../types/news';

const STOP_WORDS = new Set([
  'der', 'die', 'das', 'ein', 'eine', 'einer', 'und', 'oder', 'aber', 'dass', 'für', 'von', 'mit', 'auf', 'aus', 'bei',
  'nach', 'über', 'unter', 'sind', 'wird', 'wurde', 'haben', 'nicht', 'auch', 'noch', 'wie', 'sich', 'zum', 'zur',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'were', 'not', 'but', 'into', 'about',
  'les', 'des', 'une', 'pour', 'dans', 'par', 'sur', 'avec', 'los', 'las', 'una', 'por', 'con', 'del', 'gli', 'che',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/[\s-]+/)
    .filter(tok => tok.length >= 3 && !STOP_WORDS.has(tok));
}

function docText(article: NewsArticle): string {
  return `${article.title} ${article.title} ${article.summary} ${(article.keywords ?? []).join(' ')}`;
}

/**
 * Lightweight local TF-IDF cosine similarity for "Mehr wie das" / semantic search.
 * Runs 100% locally with zero cloud calls.
 */
export function findRelatedStories(
  target: NewsArticle,
  candidates: readonly NewsArticle[],
  limit = 5,
): Array<{ article: NewsArticle; score: number }> {
  const pool = candidates.filter(a => a.id !== target.id && a.link !== target.link);
  if (pool.length === 0) return [];

  const allDocs = [target, ...pool].map(a => tokenize(docText(a)));
  const df = new Map<string, number>();
  for (const tokens of allDocs) {
    for (const unique of new Set(tokens)) {
      df.set(unique, (df.get(unique) ?? 0) + 1);
    }
  }
  const n = allDocs.length;
  const toVector = (tokens: string[]): Map<string, number> => {
    const tf = new Map<string, number>();
    for (const tok of tokens) tf.set(tok, (tf.get(tok) ?? 0) + 1);
    const vec = new Map<string, number>();
    for (const [tok, count] of tf.entries()) {
      const idf = Math.log((n + 1) / ((df.get(tok) ?? 0) + 1)) + 1;
      vec.set(tok, count * idf);
    }
    return vec;
  };

  const cosine = (a: Map<string, number>, b: Map<string, number>): number => {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (const [tok, va] of a.entries()) {
      normA += va * va;
      const vb = b.get(tok);
      if (vb) dot += va * vb;
    }
    for (const vb of b.values()) normB += vb * vb;
    if (!normA || !normB) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  };

  const targetVec = toVector(allDocs[0]);
  return pool
    .map((article, idx) => ({
      article,
      score: Number(cosine(targetVec, toVector(allDocs[idx + 1])).toFixed(4)),
    }))
    .filter(item => item.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
