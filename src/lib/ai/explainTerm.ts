import type { AppLanguage, NewsArticle } from '../../types/news';
import { buildGroundedPrompt, parseArticleAnswer } from './aiResponse';

export interface TermExplanationResult {
  found: boolean;
  explanation: string | null;
  quote: string | null;
  notFoundLabel: string;
}

const NOT_FOUND_COPY: Record<AppLanguage, string> = {
  de: 'Im Text nicht erklärt',
  en: 'Not explained in the article',
  fr: 'Non expliqué dans l’article',
  es: 'No explicado en el texto',
  it: 'Non spiegato nel testo',
  pt: 'Não explicado no texto',
};

function buildExplainTermPrompt(article: NewsArticle, term: string, lang: AppLanguage = 'de') {
  const cleanTerm = term.trim().slice(0, 80);
  const text = (article.paragraphs.join('\n\n') || article.summary).slice(0, 8000);
  const prompt = buildGroundedPrompt(
    `Explain the term "${cleanTerm}" strictly using only the provided article text in language "${lang}". ` +
    'Return JSON only: {"answer":"Short explanation","quote":"Verbatim contiguous quote from text"}. ' +
    'If the term is not explained by the article text, return {"answer":null,"quote":null}.',
    { term: cleanTerm, text },
  );
  return { prompt, text };
}
void buildExplainTermPrompt;

/**
 * Parses and strictly verifies a term explanation response.
 * Any answer without a verbatim matching quote from the article text is rejected.
 */
export function verifyTermExplanation(
  rawResponse: string,
  articleText: string,
  lang: AppLanguage = 'de',
): TermExplanationResult {
  const notFoundLabel = NOT_FOUND_COPY[lang] ?? NOT_FOUND_COPY.de;
  try {
    const parsed = parseArticleAnswer(rawResponse, articleText);
    if (parsed.answer === null || parsed.quote === null) {
      return { found: false, explanation: null, quote: null, notFoundLabel };
    }
    return {
      found: true,
      explanation: parsed.answer,
      quote: parsed.quote,
      notFoundLabel,
    };
  } catch {
    return { found: false, explanation: null, quote: null, notFoundLabel };
  }
}

/**
 * Zero-AI fallback: locates a sentence in the article containing the term.
 */
export function explainTermExtractive(
  articleText: string,
  term: string,
  lang: AppLanguage = 'de',
): TermExplanationResult {
  const notFoundLabel = NOT_FOUND_COPY[lang] ?? NOT_FOUND_COPY.de;
  const clean = term.trim().toLowerCase();
  if (!clean || !articleText.trim()) {
    return { found: false, explanation: null, quote: null, notFoundLabel };
  }
  const sentences = articleText.split(/(?<=[.!?])\s+/);
  const hit = sentences.find(s => s.toLowerCase().includes(clean));
  if (!hit) {
    return { found: false, explanation: null, quote: null, notFoundLabel };
  }
  const trimmed = hit.trim().slice(0, 420);
  return { found: true, explanation: trimmed, quote: trimmed, notFoundLabel };
}
