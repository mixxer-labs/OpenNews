import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppLanguage } from '../../types/news';

type PromptSession = { prompt(input: string): Promise<string>; destroy(): void };
type LanguageModelOptions = {
  expectedInputs?: Array<{ type: 'text'; languages: string[] }>;
  expectedOutputs?: Array<{ type: 'text'; languages: string[] }>;
};
type BrowserModel = {
  availability(options?: LanguageModelOptions): Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
  create(options?: LanguageModelOptions): Promise<PromptSession>;
};

const android = registerPlugin<{
  availability(): Promise<{ supported: boolean }>;
  summarize(options: { text: string; language?: string }): Promise<{ summary: string }>;
}>('LocalSummary');

function browserModel() {
  return (globalThis as typeof globalThis & { LanguageModel?: BrowserModel }).LanguageModel;
}

function languageOptionsFor(lang: AppLanguage): LanguageModelOptions {
  return {
    expectedInputs: [{ type: 'text', languages: [lang] }],
    expectedOutputs: [{ type: 'text', languages: [lang] }],
  };
}

export async function localAIAvailable(lang: AppLanguage = 'de') {
  try {
    if (Capacitor.getPlatform() === 'android') return (await android.availability()).supported;
    const model = browserModel();
    if (!model) return false;
    const options = languageOptionsFor(lang);
    let availability: 'available' | 'downloadable' | 'downloading' | 'unavailable';
    try {
      availability = await model.availability(options);
    } catch {
      availability = await model.availability();
    }
    return Boolean(availability && availability !== 'unavailable');
  } catch {
    return false;
  }
}

export async function createBrowserAISession(lang: AppLanguage = 'de'): Promise<PromptSession> {
  const model = browserModel();
  if (!model) throw new Error('Dieses Gerät stellt kein lokales KI-Modell bereit.');
  try {
    return await model.create(languageOptionsFor(lang));
  } catch {
    return model.create();
  }
}

export async function summarizeOnAndroid(text: string, language: AppLanguage = 'en') {
  return (await android.summarize({ text, language })).summary;
}
