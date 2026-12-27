import type { AppLanguage, NewsArticle } from '../../types/news';
import type { ArticleAnswer } from './aiResponse';
import { normalizeCompareText, splitOriginalSentences, summarizeExtractive } from './extractiveSummary';

const QUESTION_STOP_WORDS = new Set([
  // DE
  'der', 'die', 'das', 'ein', 'eine', 'einer', 'eines', 'einem', 'einen', 'und', 'oder', 'aber',
  'dass', 'mit', 'von', 'für', 'auf', 'ist', 'sind', 'war', 'waren', 'wird', 'werden', 'wurde',
  'wurden', 'hat', 'haben', 'hatte', 'nach', 'über', 'unter', 'bei', 'aus', 'zum', 'zur', 'dem',
  'den', 'des', 'sich', 'nicht', 'auch', 'noch', 'wie', 'was', 'wer', 'wann', 'warum', 'welche',
  'welcher', 'welches', 'wieso', 'gibt', 'steht', 'geht', 'laut', 'artikel', 'text', 'quelle',
  'diesem', 'dieser', 'dieses', 'diese', 'bis',
  // EN
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'has', 'have', 'had',
  'into', 'over', 'after', 'about', 'what', 'when', 'where', 'which', 'who', 'why', 'how', 'does',
  'did', 'will', 'would', 'could', 'should', 'article', 'text', 'according', 'says', 'said',
  // FR / ES / IT / PT (common question glue words)
  'que', 'qui', 'quoi', 'pour', 'avec', 'dans', 'est', 'sont', 'une', 'des', 'les', 'por', 'con',
  'como', 'para', 'una', 'los', 'las', 'del', 'che', 'per', 'non', 'della', 'dello', 'uma', 'dos',
]);

const CONTEXT_MARKER_RE = /\b(?:seit|bereits|zuvor|bisher|ursprünglich|hintergrund|früher|damals|monate|jahre|jahrzehnt|begann|startete|vorgeschichte|since|already|previously|earlier|background|years|months|began|started|depuis|déjà|desde|anteriormente|dalla|già|desde|antes|20\d{2}|19\d{2})\b/i;

const LOCAL_NO_AI_LABELS: Record<AppLanguage, string> = {
  de: 'Lokal (ohne KI)',
  en: 'Local (no AI)',
  fr: 'Local (sans IA)',
  es: 'Local (sin IA)',
  it: 'Locale (senza IA)',
  pt: 'Local (sem IA)',
};

export function localNoAiLabel(lang: AppLanguage = 'de'): string {
  return LOCAL_NO_AI_LABELS[lang] ?? LOCAL_NO_AI_LABELS.de;
}

function tokenizeQuestion(question: string): string[] {
  const normalized = normalizeCompareText(question);
  if (!normalized) return [];
  const words = normalized
    .split(' ')
    .filter(token => (token.length >= 3 || /^\d+$/.test(token)) && !QUESTION_STOP_WORDS.has(token));
  return [...new Set(words)];
}

function stemMatches(token: string, sentenceTokens: string[]): boolean {
  if (sentenceTokens.includes(token)) return true;
  if (token.length >= 5) {
    const prefix = token.slice(0, Math.max(4, token.length - 2));
    return sentenceTokens.some(candidate => candidate.startsWith(prefix) || token.startsWith(candidate.slice(0, 5)) && candidate.length >= 5);
  }
  return false;
}

function scoreSentenceForQuestion(
  sentence: string,
  questionTokens: string[],
  rawQuestionLower: string,
): number {
  const normalizedSentence = normalizeCompareText(sentence);
  if (!normalizedSentence) return 0;
  const sentenceTokens = normalizedSentence.split(' ').filter(Boolean);
  let score = 0;
  let matched = 0;

  for (const token of questionTokens) {
    if (stemMatches(token, sentenceTokens)) {
      matched++;
      score += /^\d+$/.test(token) ? 3 : token.length >= 7 ? 2.2 : 1.5;
    }
  }

  if (matched === 0) return 0;
  // Boost questions asking "wann/when/bis wann" when the sentence contains a date/year/time cue
  if (/\b(?:wann|when|datum|date|jahr|year|frist|bis)\b/.test(rawQuestionLower) && /\b(?:\d{1,2}\.\s*[a-zäöüß]+|20\d{2}|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|january|february|march|june|july|august|september|october|november|december|freitag|montag|dienstag|mittwoch|donnerstag|samstag|sonntag|woche|monat)\b/i.test(sentence)) {
    score += 1.6;
  }
  // Boost questions asking "wie viel / wie hoch / kosten / prozent / how much / how many" for numeric sentences
  if (/\b(?:wie viel|wieviel|wie hoch|kosten|preis|prozent|zahl|how much|how many|cost|price|percent)\b/.test(rawQuestionLower) && /\b\d+(?:[.,]\d+)?\s*(?:%|prozent|percent|euro|eur|€|usd|\$|mio|mrd|million|billion)?\b/i.test(sentence)) {
    score += 1.6;
  }
  // Slight preference for concise readable sentences
  if (sentence.length >= 35 && sentence.length <= 260) score += 0.4;
  return score;
}

/**
 * Purely local extractive Q&A fallback for devices without Gemini Nano or a cloud key.
 * Returns a verbatim sentence from the article (or multi-source reports) matching the question,
 * or `{ answer: null, quote: null }` when no sentence supports an answer.
 */
export function answerArticleQuestionLocal(
  article: NewsArticle,
  question: string,
  reports?: readonly NewsArticle[],
  lang: AppLanguage = 'de',
): ArticleAnswer {
  const cleanQuestion = question.trim();
  const questionTokens = tokenizeQuestion(cleanQuestion);
  if (!cleanQuestion || questionTokens.length === 0) {
    return { answer: null, quote: null };
  }

  const rawQuestionLower = cleanQuestion.toLowerCase();
  const uniqueSources = reports && new Set(reports.map(r => r.sourceId)).size >= 2
    ? [...new Map([article, ...reports.filter(r => r.id !== article.id)].map(r => [r.sourceId, r])).values()].slice(0, 8)
    : null;

  if (uniqueSources) {
    let best: { sourceName: string; sentence: string; score: number } | null = null;
    for (const sourceArticle of uniqueSources) {
      const text = sourceArticle.paragraphs.join('\n\n') || sourceArticle.summary || sourceArticle.title;
      const sentences = splitOriginalSentences(text, lang);
      for (const sentence of sentences) {
        const score = scoreSentenceForQuestion(sentence, questionTokens, rawQuestionLower);
        if (score > 0 && (!best || score > best.score)) {
          best = { sourceName: sourceArticle.sourceName, sentence, score };
        }
      }
    }
    if (!best || best.score < 1.5) return { answer: null, quote: null };
    const trimmed = best.sentence.trim().slice(0, 420);
    return { answer: `[${best.sourceName}] ${trimmed}`, quote: trimmed };
  }

  const body = article.paragraphs.join('\n\n') || article.summary;
  const sentences = splitOriginalSentences(body, lang);
  let best: { sentence: string; score: number } | null = null;
  for (const sentence of sentences) {
    const score = scoreSentenceForQuestion(sentence, questionTokens, rawQuestionLower);
    if (score > 0 && (!best || score > best.score)) {
      best = { sentence, score };
    }
  }
  if (!best || best.score < 1.5) {
    return { answer: null, quote: null };
  }
  const trimmed = best.sentence.trim().slice(0, 420);
  return { answer: trimmed, quote: trimmed };
}

/**
 * Purely local extractive background/timeline helper ("Was bisher geschah").
 * Prioritizes sentences with temporal or background markers in original reading order,
 * falling back to `summarizeExtractive` when none are present.
 */
export function extractArticleContextLocal(
  article: Pick<NewsArticle, 'paragraphs' | 'summary'>,
  lang: AppLanguage = 'de',
  max: number = 4,
): string[] {
  const body = article.paragraphs.join('\n\n') || article.summary;
  if (!body.trim() || max <= 0) return [];
  const sentences = splitOriginalSentences(body, lang);
  if (sentences.length <= max) return sentences;

  const marked = sentences
    .map((sentence, idx) => ({
      sentence,
      idx,
      hasMarker: CONTEXT_MARKER_RE.test(sentence),
    }))
    .filter(item => item.hasMarker);

  if (marked.length >= 2) {
    return marked.slice(0, max).map(item => item.sentence);
  }
  return summarizeExtractive(body, lang, max);
}
