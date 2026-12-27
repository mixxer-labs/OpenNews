import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  detectLanguageWithChromeAI,
  getChromeSummarizerAvailability,
  summarizeWithChromeAI,
  translateWithChromeAI,
  type ChromeDownloadMonitor,
} from './chromeBuiltinAI.ts';

type TestGlobal = typeof globalThis & {
  Summarizer?: unknown;
  Translator?: unknown;
  LanguageDetector?: unknown;
  LanguageModel?: unknown;
};

function withGlobals(patch: Partial<TestGlobal>, run: () => Promise<void>): Promise<void> {
  const g = globalThis as TestGlobal;
  const prev = {
    Summarizer: g.Summarizer,
    Translator: g.Translator,
    LanguageDetector: g.LanguageDetector,
    LanguageModel: g.LanguageModel,
  };
  Object.assign(g, patch);
  return run().finally(() => {
    g.Summarizer = prev.Summarizer;
    g.Translator = prev.Translator;
    g.LanguageDetector = prev.LanguageDetector;
    g.LanguageModel = prev.LanguageModel;
  });
}

describe('chromeBuiltinAI', () => {
  it('returns unavailable cleanly when Chrome AI APIs are missing (e.g. Firefox/Safari)', async () => {
    await withGlobals(
      { Summarizer: undefined, Translator: undefined, LanguageDetector: undefined, LanguageModel: undefined },
      async () => {
        assert.equal(await getChromeSummarizerAvailability('de', 'de'), 'unavailable');
        assert.equal(await detectLanguageWithChromeAI('Hallo Welt'), null);
        assert.equal(await translateWithChromeAI('Hello', 'en', 'de'), null);
        assert.equal(await summarizeWithChromeAI({ text: 'Hallo Welt', inputLang: 'de', outputLang: 'de' }), null);
      },
    );
  });

  it('never auto-downloads a downloadable model unless allowDownload is explicitly true', async () => {
    let created = false;
    const progressValues: number[] = [];
    await withGlobals(
      {
        Summarizer: {
          availability: async () => 'downloadable',
          create: async (opts: { monitor?: (m: ChromeDownloadMonitor) => void }) => {
            created = true;
            opts.monitor?.({
              addEventListener: (_type, cb) => {
                cb({ loaded: 0.5, total: 1 });
                cb({ loaded: 1, total: 1 });
              },
            });
            return {
              summarize: async () => 'Summary text',
              destroy: () => {},
            };
          },
        },
        LanguageModel: undefined,
      },
      async () => {
        const skipped = await summarizeWithChromeAI({ text: 'Long text', inputLang: 'en', outputLang: 'en' });
        assert.equal(skipped, null);
        assert.equal(created, false);

        const downloaded = await summarizeWithChromeAI({
          text: 'Long text',
          inputLang: 'en',
          outputLang: 'en',
          allowDownload: true,
          onProgress: pct => progressValues.push(pct),
        });
        assert.equal(created, true);
        assert.equal(downloaded?.text, 'Summary text');
        assert.deepEqual(progressValues, [50, 100]);
      },
    );
  });

  it('streams chunks and always calls destroy() even on completion', async () => {
    let destroyed = false;
    const chunks: string[] = [];
    await withGlobals(
      {
        Summarizer: {
          availability: async () => 'available',
          create: async () => ({
            summarize: async () => 'unused',
            async *summarizeStreaming() {
              yield 'Punkt 1. ';
              yield 'Punkt 2.';
            },
            destroy: () => { destroyed = true; },
          }),
        },
      },
      async () => {
        const res = await summarizeWithChromeAI({
          text: 'Article body',
          inputLang: 'en',
          outputLang: 'en',
          onChunk: partial => chunks.push(partial),
        });
        assert.equal(res?.text, 'Punkt 1. Punkt 2.');
        assert.equal(res?.via, 'summarizer');
        assert.deepEqual(chunks, ['Punkt 1. ', 'Punkt 1. Punkt 2.']);
        assert.equal(destroyed, true);
      },
    );
  });

  it('falls back to English Summarizer + local Translator for German when Summarizer/Prompt lack de', async () => {
    await withGlobals(
      {
        Summarizer: {
          availability: async (opts: { outputLanguage?: string }) => (opts.outputLanguage === 'en' ? 'available' : 'unavailable'),
          create: async () => ({
            summarize: async () => 'English key point.',
            destroy: () => {},
          }),
        },
        LanguageModel: undefined,
        Translator: {
          availability: async () => 'available',
          create: async () => ({
            translate: async () => 'Deutscher Kernpunkt.',
            destroy: () => {},
          }),
        },
      },
      async () => {
        const res = await summarizeWithChromeAI({ text: 'Text', inputLang: 'en', outputLang: 'de' });
        assert.deepEqual(res, { text: 'Deutscher Kernpunkt.', via: 'summarizer-translated' });
      },
    );
  });

  it('detects language via LanguageDetector when available', async () => {
    await withGlobals(
      {
        LanguageDetector: {
          availability: async () => 'available',
          create: async () => ({
            detect: async () => [{ detectedLanguage: 'fr', confidence: 0.98 }],
            destroy: () => {},
          }),
        },
      },
      async () => {
        const res = await detectLanguageWithChromeAI('Bonjour le monde');
        assert.deepEqual(res, { language: 'fr', confidence: 0.98 });
      },
    );
  });
});
