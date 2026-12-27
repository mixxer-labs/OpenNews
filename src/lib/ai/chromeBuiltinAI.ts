import type { AIAvailability, AppLanguage } from '../../types/news';

/**
 * Minimal ambient types for Chrome Built-in AI APIs (no external @types package needed).
 */
export interface ChromeSummarizerOptions {
  type?: 'key-points' | 'tldr' | 'teaser' | 'headline';
  format?: 'plain-text' | 'markdown';
  length?: 'short' | 'medium' | 'long';
  expectedInputLanguages?: string[];
  outputLanguage?: string;
  signal?: AbortSignal;
  monitor?: (monitor: ChromeDownloadMonitor) => void;
}

export interface ChromeDownloadMonitor {
  addEventListener(type: 'downloadprogress', listener: (event: { loaded?: number; total?: number }) => void): void;
}

export interface ChromeSummarizerInstance {
  summarize(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  summarizeStreaming?(input: string, options?: { signal?: AbortSignal }): AsyncIterable<string>;
  destroy(): void;
}

export interface ChromeSummarizerGlobal {
  availability(options?: ChromeSummarizerOptions): Promise<AIAvailability>;
  create(options?: ChromeSummarizerOptions): Promise<ChromeSummarizerInstance>;
}

export interface ChromeTranslatorOptions {
  sourceLanguage: string;
  targetLanguage: string;
  signal?: AbortSignal;
  monitor?: (monitor: ChromeDownloadMonitor) => void;
}

export interface ChromeTranslatorInstance {
  translate(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  destroy(): void;
}

export interface ChromeTranslatorGlobal {
  availability(options: ChromeTranslatorOptions): Promise<AIAvailability>;
  create(options: ChromeTranslatorOptions): Promise<ChromeTranslatorInstance>;
}

export interface ChromeLanguageDetectorInstance {
  detect(input: string): Promise<Array<{ detectedLanguage: string; confidence: number }>>;
  destroy(): void;
}

export interface ChromeLanguageDetectorGlobal {
  availability(): Promise<AIAvailability>;
  create(options?: { monitor?: (monitor: ChromeDownloadMonitor) => void }): Promise<ChromeLanguageDetectorInstance>;
}

export interface ChromeLanguageModelOptions {
  expectedInputs?: Array<{ type: 'text'; languages: string[] }>;
  expectedOutputs?: Array<{ type: 'text'; languages: string[] }>;
  signal?: AbortSignal;
  monitor?: (monitor: ChromeDownloadMonitor) => void;
}

export interface ChromeLanguageModelInstance {
  prompt(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  promptStreaming?(input: string, options?: { signal?: AbortSignal }): AsyncIterable<string>;
  destroy(): void;
}

export interface ChromeLanguageModelGlobal {
  availability(options?: ChromeLanguageModelOptions): Promise<AIAvailability>;
  create(options?: ChromeLanguageModelOptions): Promise<ChromeLanguageModelInstance>;
}

type ChromeAIGlobal = typeof globalThis & {
  Summarizer?: ChromeSummarizerGlobal;
  Translator?: ChromeTranslatorGlobal;
  LanguageDetector?: ChromeLanguageDetectorGlobal;
  LanguageModel?: ChromeLanguageModelGlobal;
};

function aiGlobals(): ChromeAIGlobal {
  return globalThis as ChromeAIGlobal;
}

function attachDownloadProgress(
  onProgress?: (percent: number) => void,
): ((monitor: ChromeDownloadMonitor) => void) | undefined {
  if (!onProgress) return undefined;
  return monitor => {
    monitor.addEventListener('downloadprogress', event => {
      const total = typeof event.total === 'number' && event.total > 0 ? event.total : 1;
      const loaded = typeof event.loaded === 'number' ? event.loaded : 0;
      const pct = Math.max(0, Math.min(100, Math.round((loaded / total) * 100)));
      onProgress(pct);
    });
  };
}

export async function getChromeSummarizerAvailability(
  inputLang: AppLanguage,
  outputLang: AppLanguage,
): Promise<AIAvailability> {
  const api = aiGlobals().Summarizer;
  if (!api) return 'unavailable';
  try {
    return (await api.availability({
      type: 'key-points',
      format: 'plain-text',
      expectedInputLanguages: [inputLang],
      outputLanguage: outputLang,
    })) ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function getChromeTranslatorAvailability(
  sourceLanguage: string,
  targetLanguage: string,
): Promise<AIAvailability> {
  const api = aiGlobals().Translator;
  if (!api) return 'unavailable';
  try {
    return (await api.availability({ sourceLanguage, targetLanguage })) ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function getChromeLanguageDetectorAvailability(): Promise<AIAvailability> {
  const api = aiGlobals().LanguageDetector;
  if (!api) return 'unavailable';
  try {
    return (await api.availability()) ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function getChromePromptAvailability(outputLang: AppLanguage): Promise<AIAvailability> {
  const api = aiGlobals().LanguageModel;
  if (!api) return 'unavailable';
  const options: ChromeLanguageModelOptions = {
    expectedInputs: [{ type: 'text', languages: [outputLang] }],
    expectedOutputs: [{ type: 'text', languages: [outputLang] }],
  };
  try {
    return (await api.availability(options)) ?? 'unavailable';
  } catch {
    try {
      return (await api.availability()) ?? 'unavailable';
    } catch {
      return 'unavailable';
    }
  }
}

export async function detectLanguageWithChromeAI(text: string): Promise<{ language: string; confidence: number } | null> {
  const api = aiGlobals().LanguageDetector;
  if (!api || !text.trim()) return null;
  const avail = await getChromeLanguageDetectorAvailability();
  if (avail !== 'available') return null;
  const detector = await api.create();
  try {
    const results = await detector.detect(text.slice(0, 2000));
    const top = results[0];
    if (!top?.detectedLanguage) return null;
    return { language: top.detectedLanguage, confidence: top.confidence };
  } finally {
    detector.destroy();
  }
}

export async function translateWithChromeAI(
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
  options?: { allowDownload?: boolean; onProgress?: (percent: number) => void; signal?: AbortSignal },
): Promise<string | null> {
  const api = aiGlobals().Translator;
  if (!api || !text.trim()) return null;
  const avail = await getChromeTranslatorAvailability(sourceLanguage, targetLanguage);
  if (avail === 'unavailable' || avail === 'downloading') return null;
  if (avail === 'downloadable' && !options?.allowDownload) return null;

  const translator = await api.create({
    sourceLanguage,
    targetLanguage,
    signal: options?.signal,
    monitor: attachDownloadProgress(options?.onProgress),
  });
  try {
    return await translator.translate(text, { signal: options?.signal });
  } finally {
    translator.destroy();
  }
}

export interface ChromeSummarizeParams {
  text: string;
  inputLang: AppLanguage;
  outputLang: AppLanguage;
  length?: 'short' | 'medium' | 'long';
  allowDownload?: boolean;
  onProgress?: (percent: number) => void;
  onChunk?: (partial: string) => void;
  signal?: AbortSignal;
}

/**
 * Summarizes using Chrome Built-in AI with safe fallback order:
 * 1. Summarizer API if `available` (or `downloadable` + explicit user click)
 * 2. LanguageModel Prompt API in target outputLanguage
 * 3. English Summarizer + local Translator (`en -> outputLang`) ONLY when both are available
 * Returns `null` when callers should fall back to extractive/cloud.
 */
export async function summarizeWithChromeAI(params: ChromeSummarizeParams): Promise<{
  text: string;
  via: 'summarizer' | 'prompt' | 'summarizer-translated';
} | null> {
  const g = aiGlobals();
  const sumAvail = await getChromeSummarizerAvailability(params.inputLang, params.outputLang);

  if (g.Summarizer && (sumAvail === 'available' || (sumAvail === 'downloadable' && params.allowDownload))) {
    const instance = await g.Summarizer.create({
      type: 'key-points',
      format: 'plain-text',
      length: params.length ?? 'medium',
      expectedInputLanguages: [params.inputLang],
      outputLanguage: params.outputLang,
      signal: params.signal,
      monitor: attachDownloadProgress(params.onProgress),
    });
    try {
      if (params.onChunk && instance.summarizeStreaming) {
        let acc = '';
        for await (const chunk of instance.summarizeStreaming(params.text, { signal: params.signal })) {
          acc += chunk;
          params.onChunk(acc);
        }
        return { text: acc.trim(), via: 'summarizer' };
      }
      const text = await instance.summarize(params.text, { signal: params.signal });
      return { text: text.trim(), via: 'summarizer' };
    } finally {
      instance.destroy();
    }
  }

  // Fallback 2: Prompt API directly in target language (e.g. German output when Summarizer lacks de)
  const promptAvail = await getChromePromptAvailability(params.outputLang);
  if (g.LanguageModel && (promptAvail === 'available' || (promptAvail === 'downloadable' && params.allowDownload))) {
    const session = await g.LanguageModel.create({
      expectedInputs: [{ type: 'text', languages: [params.inputLang] }],
      expectedOutputs: [{ type: 'text', languages: [params.outputLang] }],
      signal: params.signal,
      monitor: attachDownloadProgress(params.onProgress),
    });
    try {
      if (params.onChunk && session.promptStreaming) {
        let acc = '';
        for await (const chunk of session.promptStreaming(params.text, { signal: params.signal })) {
          acc += chunk;
          params.onChunk(acc);
        }
        return { text: acc.trim(), via: 'prompt' };
      }
      const text = await session.prompt(params.text, { signal: params.signal });
      return { text: text.trim(), via: 'prompt' };
    } finally {
      session.destroy();
    }
  }

  // Fallback 3: English Summarizer + local Translator (only when Translator is already locally available)
  if (params.outputLang !== 'en' && g.Summarizer && g.Translator) {
    const enAvail = await getChromeSummarizerAvailability(params.inputLang, 'en');
    const trAvail = await getChromeTranslatorAvailability('en', params.outputLang);
    if (enAvail === 'available' && trAvail === 'available') {
      const enSum = await g.Summarizer.create({
        type: 'key-points',
        format: 'plain-text',
        length: params.length ?? 'medium',
        expectedInputLanguages: [params.inputLang],
        outputLanguage: 'en',
        signal: params.signal,
      });
      try {
        const englishSummary = await enSum.summarize(params.text, { signal: params.signal });
        const translated = await translateWithChromeAI(englishSummary, 'en', params.outputLang, {
          signal: params.signal,
        });
        if (translated) return { text: translated.trim(), via: 'summarizer-translated' };
      } finally {
        enSum.destroy();
      }
    }
  }

  return null;
}

export async function promptWithChromeAI(
  prompt: string,
  outputLang: AppLanguage,
  options?: { allowDownload?: boolean; onProgress?: (percent: number) => void; onChunk?: (partial: string) => void; signal?: AbortSignal },
): Promise<string | null> {
  const api = aiGlobals().LanguageModel;
  if (!api) return null;
  const avail = await getChromePromptAvailability(outputLang);
  if (avail === 'unavailable' || avail === 'downloading') return null;
  if (avail === 'downloadable' && !options?.allowDownload) return null;

  const session = await api.create({
    expectedInputs: [{ type: 'text', languages: [outputLang] }],
    expectedOutputs: [{ type: 'text', languages: [outputLang] }],
    signal: options?.signal,
    monitor: attachDownloadProgress(options?.onProgress),
  });
  try {
    if (options?.onChunk && session.promptStreaming) {
      let acc = '';
      for await (const chunk of session.promptStreaming(prompt, { signal: options?.signal })) {
        acc += chunk;
        options.onChunk(acc);
      }
      return acc.trim();
    }
    return (await session.prompt(prompt, { signal: options?.signal })).trim();
  } finally {
    session.destroy();
  }
}

export const CHROME_AI_MODEL_SIZE_HINT_GB = 22;
