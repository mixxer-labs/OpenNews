import type { NewsArticle } from '../../types/news.ts';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy.ts';

const KNOWN_ACRONYMS = new Set([
  'EU', 'EZB', 'NATO', 'SPD', 'CDU', 'CSU', 'FDP', 'AFD', 'BSW', 'USA', 'UK',
  'UN', 'UNO', 'WHO', 'KI', 'AI', 'DFB', 'BMW', 'SAP', 'VW', 'GDL', 'ÖBB',
  'SBB', 'DAX', 'ARD', 'ZDF', 'ORF', 'SRF', 'NZZ', 'RND', 'FAZ', 'SZ', 'BR',
  'WDR', 'NDR', 'SWR', 'MDR', 'RBB', 'HR', 'SR', 'DLF', 'DW', 'ECB', 'NASA',
  'ESA', 'G7', 'G20', 'CO2', 'IT', 'SMS', 'ICE', 'PDF', 'PKW', 'LKW', 'BGH',
  'AHV', 'EM', 'WM', 'TV',
]);

const TEASER_PATTERNS: readonly RegExp[] = [
  /\b(?:das glaubst du nie|sie werden nicht glauben|you won['’]?t believe|what happened next)\b/i,
  /\b(?:darum geht es|was wir bisher wissen|was wir wissen|alle infos|im überblick:?\s*$)\b/i,
  /^(?:warum|wieso|weshalb|so reagiert|so tickt|das steckt hinter)\b/i,
  /\b(?:jetzt spricht|jetzt reagiert|plötzlich|ausgerechnet)\b/i,
];

const HYPE_WORDS = new Set([
  'wahnsinn', 'hammer', 'schock', 'sensation', 'irre', 'mega', 'krass',
  'enthüllt', 'unfassbar', 'unglaublich', 'skandal', 'eklat', 'knall',
  'dramatisch', 'explosion', 'beispiellos', 'shocking', 'bombshell',
]);

/**
 * Scores an existing headline for factual neutrality (0..100).
 * Never rewrites text — used solely to pick the calmest original headline
 * among reports of the same story cluster.
 */
export function scoreHeadlineNeutrality(title: string): number {
  const trimmed = title.trim();
  if (!trimmed) return 0;

  let score = 100;

  // Teaser / clickbait phrasing
  for (const pattern of TEASER_PATTERNS) {
    if (pattern.test(trimmed)) score -= 20;
  }

  // Trailing question mark or exclamation marks
  if (trimmed.endsWith('?')) score -= 15;
  const exclamations = (trimmed.match(/!/g) ?? []).length;
  if (exclamations > 0) score -= Math.min(30, exclamations * 15);
  if (/\?!|\!\?/.test(trimmed)) score -= 10;

  // Words: ALL-CAPS (excluding known acronyms) and hype superlatives
  const words = trimmed.match(/[\p{L}\p{N}]+/gu) ?? [];
  let capsPenalty = 0;
  let hypePenalty = 0;
  for (const word of words) {
    if (word.length >= 4 && word === word.toUpperCase() && /[\p{L}]/u.test(word) && !KNOWN_ACRONYMS.has(word)) {
      capsPenalty += 12;
    }
    const lower = word.toLowerCase();
    if (HYPE_WORDS.has(lower)) {
      hypePenalty += 12;
    }
  }
  score -= Math.min(36, capsPenalty);
  score -= Math.min(36, hypePenalty);

  // Subtle bonus/protection against excessively short sensational fragments
  if (trimmed.length < 18) score -= 8;

  return Math.max(0, Math.min(100, score));
}

/**
 * Selects the most neutral existing report in a cluster verbatim.
 * Tie-breakers: free-to-read first, then newest publication date.
 */
export function pickMostNeutralReport<T extends NewsArticle>(reports: readonly T[]): T {
  if (reports.length <= 1) return reports[0];

  let best = reports[0];
  let bestScore = scoreHeadlineNeutrality(best.title);
  let bestPaywalled = Boolean(best.isPaywalled ?? isLikelyPaywalledArticle(best));
  let bestTs = Date.parse(best.publishedAt) || 0;

  for (let i = 1; i < reports.length; i += 1) {
    const candidate = reports[i];
    const score = scoreHeadlineNeutrality(candidate.title);
    const paywalled = Boolean(candidate.isPaywalled ?? isLikelyPaywalledArticle(candidate));
    const ts = Date.parse(candidate.publishedAt) || 0;

    const better =
      score > bestScore
      || (score === bestScore && !paywalled && bestPaywalled)
      || (score === bestScore && paywalled === bestPaywalled && ts > bestTs);

    if (better) {
      best = candidate;
      bestScore = score;
      bestPaywalled = paywalled;
      bestTs = ts;
    }
  }

  return best;
}
