import type { AISummaryResult, AppLanguage, NewsArticle } from '../../../types/news';
import {
  areSentencesTooSimilar,
  extractiveSummaryLabel,
  splitOriginalSentences,
  summarizeExtractive,
} from '../../ai/extractiveSummary';

export function generateLocalExtractiveSummary(
  article: NewsArticle,
  lang: AppLanguage = 'de',
): AISummaryResult {
  const teaser = (article.summary ?? '').trim();
  const title = (article.title ?? '').trim();
  const bodyParagraphs = (article.paragraphs ?? [])
    .map(p => p.trim())
    .filter(p => p.length >= 28 && !areSentencesTooSimilar(p, title));

  const bodyText = bodyParagraphs
    .flatMap(p => splitOriginalSentences(p, lang))
    .filter(sentence =>
      sentence.length >= 28
      && !areSentencesTooSimilar(sentence, title)
      && (!teaser || !areSentencesTooSimilar(sentence, teaser)),
    )
    .join(' ');

  const uniqueBody = summarizeExtractive(bodyText, lang, 3);
  if (uniqueBody.length >= 2) {
    return {
      bullets: uniqueBody,
      mode: 'local',
      isPreviewOnly: false,
      providerLabel: extractiveSummaryLabel(lang),
      generatedAt: new Date().toISOString(),
    };
  }

  const fallbackText = bodyParagraphs.join(' ').trim() || teaser || title;
  const bullets = summarizeExtractive(fallbackText, lang, 3);
  return {
    bullets: bullets.length ? bullets : [fallbackText || title],
    mode: 'local',
    isPreviewOnly: true,
    providerLabel: extractiveSummaryLabel(lang),
    generatedAt: new Date().toISOString(),
  };
}
