import { Capacitor } from '@capacitor/core';
import type { AIProviderConfig, AISummaryResult, AppLanguage, NewsArticle, SummaryStyle } from '../../types/news';
import { withAIResult } from './aiCache';
import { buildGroundedPrompt, groundSummaryBullets, isPromptInjectionOutput, parseSummaryBullets, type ArticleAnswer } from './aiResponse';
import { summarizeWithChromeAI } from './chromeBuiltinAI';
import { extractiveSummaryLabel, splitOriginalSentences, summarizeExtractive } from './extractiveSummary';
import { summarizeOnAndroid } from './localAI';
import { answerArticleQuestionLocal, extractArticleContextLocal } from './localFallback';
import { resolveProviderForCapability } from './router';
import { buildProvenance } from './router';
import { getSummaryInstruction, resolveSummaryStyle, SUMMARY_STYLES } from './summaryStyles';

export { DEFAULT_AI_CONFIG, migrateAIConfig } from './aiConfig';
export { resolveProviderForCapability };

export type AIErrorCode =
  | 'ai_device_english_min_length'
  | 'ai_empty_question'
  | 'ai_device_unavailable'
  | 'ai_device_ready'
  | 'ai_wifi_required'
  | 'ai_device_busy'
  | 'ai_cancelled';

export class AIError extends Error {
  readonly code: AIErrorCode;
  readonly status?: number;
  constructor(code: AIErrorCode, status?: number) {
    super(code);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
  }
}

const AI_ERROR_MESSAGES: Record<AppLanguage, Record<AIErrorCode, string>> = {
  de: {
    ai_device_english_min_length: 'Die Android-KI benötigt einen englischen Artikel mit mehr als 400 Zeichen.',
    ai_empty_question: 'Bitte gib eine Frage ein.',
    ai_device_unavailable: 'Dieses Gerät stellt kein lokales KI-Modell bereit.',
    ai_device_ready: 'Lokales Modell wird unterstützt.',
    ai_wifi_required: 'Dieser Modell-Download ist standardmäßig nur im WLAN erlaubt.',
    ai_device_busy: 'Die lokale Geräte-KI ist gerade ausgelastet. Bitte kurz warten.',
    ai_cancelled: 'KI-Anfrage abgebrochen.',
  },
  en: {
    ai_device_english_min_length: 'On-device Android AI requires an English article longer than 400 characters.',
    ai_empty_question: 'Please enter a question.',
    ai_device_unavailable: 'This device does not provide a local AI model.',
    ai_device_ready: 'Local model is supported.',
    ai_wifi_required: 'This model download is restricted to Wi-Fi by default.',
    ai_device_busy: 'On-device AI is temporarily busy. Please try again shortly.',
    ai_cancelled: 'AI request cancelled.',
  },
  fr: {
    ai_device_english_min_length: 'L’IA locale Android nécessite un article en anglais de plus de 400 caractères.',
    ai_empty_question: 'Veuillez saisir une question.',
    ai_device_unavailable: 'Cet appareil ne propose pas de modèle d’IA local.',
    ai_device_ready: 'Le modèle local est pris en charge.',
    ai_wifi_required: 'Ce téléchargement de modèle est réservé au Wi-Fi par défaut.',
    ai_device_busy: 'L’IA locale est temporairement occupée.',
    ai_cancelled: 'Requête IA annulée.',
  },
  es: {
    ai_device_english_min_length: 'La IA local de Android requiere un artículo en inglés de más de 400 caracteres.',
    ai_empty_question: 'Introduce una pregunta.',
    ai_device_unavailable: 'Este dispositivo no ofrece un modelo de IA local.',
    ai_device_ready: 'El modelo local es compatible.',
    ai_wifi_required: 'Esta descarga de modelo solo se permite por Wi-Fi por defecto.',
    ai_device_busy: 'La IA local está ocupada temporalmente.',
    ai_cancelled: 'Solicitud de IA cancelada.',
  },
  it: {
    ai_device_english_min_length: 'L’IA locale Android richiede un articolo in inglese di oltre 400 caratteri.',
    ai_empty_question: 'Inserisci una domanda.',
    ai_device_unavailable: 'Questo dispositivo non fornisce un modello IA locale.',
    ai_device_ready: 'Il modello locale è supportato.',
    ai_wifi_required: 'Questo download del modello è limitato al Wi-Fi per impostazione predefinita.',
    ai_device_busy: 'L’IA locale è temporaneamente occupata.',
    ai_cancelled: 'Richiesta IA annullata.',
  },
  pt: {
    ai_device_english_min_length: 'A IA local do Android requer um artigo em inglês com mais de 400 caracteres.',
    ai_empty_question: 'Introduza uma pergunta.',
    ai_device_unavailable: 'Este dispositivo não disponibiliza um modelo de IA local.',
    ai_device_ready: 'O modelo local é suportado.',
    ai_wifi_required: 'Esta transferência de modelo só é permitida por Wi-Fi por predefinição.',
    ai_device_busy: 'A IA local está temporariamente ocupada.',
    ai_cancelled: 'Pedido de IA cancelado.',
  },
};

export function formatAIError(code: AIErrorCode, lang: AppLanguage = 'de'): string {
  return (AI_ERROR_MESSAGES[lang] ?? AI_ERROR_MESSAGES.de)[code];
}

export function buildSummaryPrompt(
  article: Pick<NewsArticle, 'title' | 'category' | 'paragraphs' | 'summary' | 'sourceName'>,
  style: SummaryStyle,
  outputLang: AppLanguage = 'de',
): string {
  const preset = SUMMARY_STYLES[style];
  const instruction = getSummaryInstruction(style, outputLang);
  const body = article.paragraphs.join('\n\n') || article.summary;
  return buildGroundedPrompt(
    `${instruction} Return JSON only with up to ${preset.max} short bullet points: {"bullets":["Key point"]}.`,
    { source: article.sourceName.slice(0, 160), category: article.category, title: article.title.slice(0, 240), text: body.slice(0, 6000) },
  );
}

function extractiveSummaryResult(
  text: string,
  inputLang: AppLanguage,
  outputLang: AppLanguage,
  maxBullets: number,
  isPreviewOnly: boolean,
): AISummaryResult {
  const providerLabel = extractiveSummaryLabel(outputLang);
  const cleanText = splitOriginalSentences(text, inputLang)
    .filter(sentence => !isPromptInjectionOutput(sentence))
    .join(' ');
  return {
    bullets: summarizeExtractive(cleanText || text, inputLang, maxBullets).filter(b => !isPromptInjectionOutput(b)),
    mode: 'local',
    isPreviewOnly,
    providerLabel,
    generatedAt: new Date().toISOString(),
    provenance: buildProvenance({
      providerId: 'extractive',
      providerLabel,
      where: 'device',
      path: 'device',
    }),
  };
}

function resolveGroundedBullets(
  rawBullets: readonly string[],
  sourceText: string,
  inputLang: AppLanguage,
  outputLang: AppLanguage,
  style: SummaryStyle,
): string[] {
  const requireSentenceMatch =
    inputLang.split(/[-_]/)[0].toLowerCase() === outputLang.split(/[-_]/)[0].toLowerCase()
    && style !== 'english';
  return groundSummaryBullets(rawBullets, sourceText, { requireSentenceMatch }).bullets;
}

export async function analyzeArticleLocal(
  article: NewsArticle,
  config: AIProviderConfig,
  language?: AppLanguage,
  signal?: AbortSignal,
  outputLang: AppLanguage = 'de',
  onChunk?: (partial: string) => void,
): Promise<AISummaryResult> {
  const text = (article.paragraphs.join('\n\n') || article.summary).slice(0, 6000);
  const style = resolveSummaryStyle(config.summaryStyle);
  const maxBullets = SUMMARY_STYLES[style].max;
  const inputLang = language ?? outputLang;
  const groundingSource = `${article.title}\n${text}`;

  if (config.mode === 'off' || text.length <= 400) {
    return extractiveSummaryResult(text, inputLang, outputLang, maxBullets, text.length <= 400);
  }

  const prompt = buildSummaryPrompt(article, style, outputLang);
  const native = Capacitor.getPlatform() === 'android';

  if (native) {
    try {
      return await withAIResult(config, 'device-summary', [article.id], prompt, async () => {
        try {
          const liteRt = await import('./liteRtLm');
          const caps = await liteRt.getLiteRtCapabilities();
          const installedId = liteRt.pickInstalledModelId(caps, config.model);
          if (installedId) {
            const gen = await liteRt.generateWithLiteRtLm(installedId, prompt, 'gpu');
            let rawBullets: string[];
            try {
              rawBullets = parseSummaryBullets(gen.text, maxBullets);
            } catch {
              rawBullets = gen.text
                .split(/\n+/)
                .map(line => line.replace(/^[-*•\d.)\s]+/, '').trim())
                .filter(Boolean)
                .slice(0, maxBullets);
            }
            const grounded = resolveGroundedBullets(rawBullets, groundingSource, inputLang, outputLang, style);
            if (grounded.length > 0) {
              const label = installedId === 'gemma-4-e4b-it'
                ? 'Gemma 4 E4B IT (auf diesem Gerät)'
                : 'Gemma 4 E2B IT (auf diesem Gerät)';
              return {
                bullets: grounded,
                mode: 'ai',
                providerLabel: label,
                generatedAt: new Date().toISOString(),
                provenance: buildProvenance({
                  providerId: 'litert-lm',
                  providerLabel: label,
                  where: 'device',
                  model: installedId,
                  path: 'device',
                }),
              };
            }
          }
        } catch {
          // Fall through to system Gemini Nano / extractive fallback
        }

        const res = await summarizeOnAndroid(text, inputLang, prompt);
        const rawBullets = res.via === 'android-summarizer'
          ? [res.text.trim()].filter(Boolean)
          : parseSummaryBullets(res.text, maxBullets);
        const grounded = resolveGroundedBullets(rawBullets, groundingSource, inputLang, outputLang, style);
        if (!grounded.length) {
          return extractiveSummaryResult(text, inputLang, outputLang, maxBullets, false);
        }
        return {
          bullets: grounded,
          mode: 'ai',
          providerLabel: 'Gemini Nano (auf diesem Gerät)',
          generatedAt: new Date().toISOString(),
          provenance: buildProvenance({
            providerId: 'android-nano',
            providerLabel: 'Gemini Nano (auf diesem Gerät)',
            where: 'device',
            model: 'gemini-nano',
            path: 'device',
          }),
        };
      });
    } catch {
      return extractiveSummaryResult(text, inputLang, outputLang, maxBullets, false);
    }
  }

  try {
    return await withAIResult(config, 'device-summary', [article.id], prompt, async () => {
      const builtin = await summarizeWithChromeAI({
        text: prompt,
        inputLang,
        outputLang,
        length: maxBullets <= 3 ? 'short' : maxBullets >= 5 ? 'long' : 'medium',
        onChunk,
        signal,
      });
      if (!builtin) {
        return extractiveSummaryResult(text, inputLang, outputLang, maxBullets, false);
      }
      let rawBullets: string[];
      try {
        rawBullets = parseSummaryBullets(builtin.text, maxBullets);
      } catch {
        rawBullets = builtin.text
          .split(/\n+/)
          .map(line => line.replace(/^[-*•\d.)\s]+/, '').trim())
          .filter(Boolean)
          .slice(0, maxBullets);
      }
      const grounded = resolveGroundedBullets(rawBullets, groundingSource, inputLang, outputLang, style);
      if (!grounded.length) {
        return extractiveSummaryResult(text, inputLang, outputLang, maxBullets, false);
      }
      return {
        bullets: grounded,
        mode: 'ai',
        providerLabel: 'Browser-KI (auf diesem Gerät)',
        generatedAt: new Date().toISOString(),
        provenance: buildProvenance({
          providerId: 'chrome-builtin',
          providerLabel: 'Browser-KI (auf diesem Gerät)',
          where: 'device',
          path: 'device',
        }),
      };
    });
  } catch {
    return extractiveSummaryResult(text, inputLang, outputLang, maxBullets, false);
  }
}

export async function askArticleQuestion(
  article: NewsArticle,
  _config: AIProviderConfig,
  question: string,
  reports?: readonly NewsArticle[],
  _lang: AppLanguage = 'de',
): Promise<ArticleAnswer> {
  if (!question.trim()) {
    throw new AIError('ai_empty_question');
  }
  return answerArticleQuestionLocal(article, question, reports);
}

export function createArticleContext(
  article: NewsArticle,
  _config: AIProviderConfig,
  lang: AppLanguage = 'de',
): Promise<string[]> {
  return Promise.resolve(extractArticleContextLocal(article, lang, 4));
}

export function summarizeMediaTranscript(
  _article: NewsArticle,
  text: string,
  _config: AIProviderConfig,
  lang: AppLanguage = 'de',
): Promise<string[]> {
  return Promise.resolve(summarizeExtractive(text, lang, 4));
}
