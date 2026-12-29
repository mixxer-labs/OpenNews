import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AIAvailability, AppLanguage } from '../../types/news';
import {
  getChromeLanguageDetectorAvailability,
  getChromePromptAvailability,
  getChromeSummarizerAvailability,
  getChromeTranslatorAvailability,
  promptWithChromeAI,
  summarizeWithChromeAI,
} from './chromeBuiltinAI';
import type { ProviderCapabilityMatrix } from './router';

export interface LocalAIPlugin {
  status(options: { feature: string; language?: string }): Promise<{
    state: AIAvailability;
    supported: boolean;
    modelVersion?: string;
  }>;
  availability(): Promise<{ supported: boolean; state?: AIAvailability }>;
  download(options: { feature: string; wifiOnly?: boolean }): Promise<{ state: AIAvailability }>;
  summarize(options: { text: string; language?: string; requestId?: string }): Promise<{ summary: string }>;
  generate(options: { prompt: string; requestId?: string }): Promise<{ text: string }>;
  cancel(options: { requestId: string }): Promise<{ cancelled: boolean }>;
  addListener?(
    eventName: 'downloadProgress',
    listenerFunc: (event: { feature: string; progress: number }) => void,
  ): Promise<{ remove: () => void }>;
}

const androidPlugin = registerPlugin<LocalAIPlugin>('LocalAI');
const legacyAndroidPlugin = registerPlugin<{
  availability(): Promise<{ supported: boolean }>;
  summarize(options: { text: string; language?: string }): Promise<{ summary: string }>;
}>('LocalSummary');

let pluginOverride: LocalAIPlugin | null = null;
let platformOverride: 'android' | 'web' | 'ios' | null = null;

export function setLocalAIPluginForTests(
  plugin: LocalAIPlugin | null,
  platform?: 'android' | 'web' | 'ios' | null,
): void {
  pluginOverride = plugin;
  platformOverride = platform ?? null;
}

function activePlatform(): string {
  return platformOverride ?? Capacitor.getPlatform();
}

function activeAndroidPlugin(): LocalAIPlugin {
  return pluginOverride ?? androidPlugin;
}

export async function getAndroidAIStatus(
  feature: 'summarize' | 'prompt' | 'embed' = 'summarize',
  language: AppLanguage = 'de',
): Promise<AIAvailability> {
  if (activePlatform() !== 'android') return 'unavailable';
  const plugin = activeAndroidPlugin();
  try {
    const res = await plugin.status({ feature, language });
    return res.state ?? (res.supported ? 'available' : 'unavailable');
  } catch {
    try {
      const legacy = await legacyAndroidPlugin.availability();
      return legacy.supported ? 'available' : 'unavailable';
    } catch {
      return 'unavailable';
    }
  }
}

async function probeLocalAICapabilities(lang: AppLanguage = 'de'): Promise<ProviderCapabilityMatrix> {
  if (activePlatform() === 'android') {
    const [summarizeState, promptState, embedState] = await Promise.all([
      getAndroidAIStatus('summarize', lang),
      getAndroidAIStatus('prompt', lang),
      getAndroidAIStatus('embed', lang),
    ]);
    const canGenerate = summarizeState === 'available' || promptState === 'available'
      ? 'available'
      : summarizeState === 'downloadable' || promptState === 'downloadable'
        ? 'downloadable'
        : summarizeState === 'downloading' || promptState === 'downloading'
          ? 'downloading'
          : 'unavailable';
    return {
      androidNano: {
        summarize: canGenerate,
        askStory: promptState,
        explainTerm: promptState,
        comparePerspectives: promptState,
        whatsNew: promptState,
        briefing: promptState,
        embed: embedState,
      },
    };
  }

  const [sumAvail, promptAvail, trAvail, detAvail] = await Promise.all([
    getChromeSummarizerAvailability(lang, lang),
    getChromePromptAvailability(lang),
    getChromeTranslatorAvailability('en', lang),
    getChromeLanguageDetectorAvailability(),
  ]);
  const summaryCombined: AIAvailability = sumAvail === 'available' || promptAvail === 'available'
    ? 'available'
    : sumAvail === 'downloadable' || promptAvail === 'downloadable'
      ? 'downloadable'
      : sumAvail === 'downloading' || promptAvail === 'downloading'
        ? 'downloading'
        : 'unavailable';
  return {
    chromeBuiltin: {
      summarize: summaryCombined,
      askStory: promptAvail,
      explainTerm: promptAvail,
      comparePerspectives: promptAvail,
      whatsNew: promptAvail,
      briefing: promptAvail,
      translate: trAvail,
      detectLanguage: detAvail,
    },
  };
}

export async function localAIAvailable(lang: AppLanguage = 'de'): Promise<boolean> {
  try {
    if (activePlatform() === 'android') {
      const [sum, prompt] = await Promise.all([
        getAndroidAIStatus('summarize', lang),
        getAndroidAIStatus('prompt', lang),
      ]);
      return sum !== 'unavailable' || prompt !== 'unavailable';
    }
    const [sum, prompt] = await Promise.all([
      getChromeSummarizerAvailability(lang, lang),
      getChromePromptAvailability(lang),
    ]);
    return sum !== 'unavailable' || prompt !== 'unavailable';
  } catch {
    return false;
  }
}

export type PromptSession = { prompt(input: string): Promise<string>; destroy(): void };

export async function createBrowserAISession(lang: AppLanguage = 'de'): Promise<PromptSession> {
  const model = (globalThis as typeof globalThis & {
    LanguageModel?: {
      create(options?: {
        expectedInputs?: Array<{ type: 'text'; languages: string[] }>;
        expectedOutputs?: Array<{ type: 'text'; languages: string[] }>;
      }): Promise<PromptSession>;
    };
  }).LanguageModel;
  if (!model) throw new Error('Dieses Gerät stellt kein lokales KI-Modell bereit.');
  try {
    return await model.create({
      expectedInputs: [{ type: 'text', languages: [lang] }],
      expectedOutputs: [{ type: 'text', languages: [lang] }],
    });
  } catch {
    return model.create();
  }
}

async function downloadAndroidAIModel(
  feature: 'summarize' | 'prompt' = 'summarize',
  wifiOnly = true,
  onProgress?: (percent: number) => void,
): Promise<AIAvailability> {
  if (activePlatform() !== 'android') return 'unavailable';
  const plugin = activeAndroidPlugin();
  let sub: { remove: () => void } | undefined;
  if (onProgress && plugin.addListener) {
    sub = await plugin.addListener('downloadProgress', event => {
      if (event.feature === feature) onProgress(event.progress);
    });
  }
  try {
    const res = await plugin.download({ feature, wifiOnly });
    return res.state;
  } finally {
    sub?.remove();
  }
}

async function cancelAndroidAIRequest(requestId: string): Promise<void> {
  if (activePlatform() !== 'android') return;
  try {
    await activeAndroidPlugin().cancel({ requestId });
  } catch {
    // Ignore cancellation failures
  }
}

export async function summarizeOnAndroid(
  text: string,
  language: AppLanguage = 'de',
  structuredPrompt?: string,
  requestId?: string,
): Promise<{ text: string; via: 'android-summarizer' | 'android-prompt' }> {
  const plugin = activeAndroidPlugin();
  const baseLang = language.split(/[-_]/)[0].toLowerCase();
  if (baseLang === 'en') {
    const sumStatus = await getAndroidAIStatus('summarize', 'en');
    if (sumStatus === 'available') {
      const res = await plugin.summarize({ text, language: 'en', requestId });
      return { text: res.summary, via: 'android-summarizer' };
    }
  }
  const promptStatus = await getAndroidAIStatus('prompt', language);
  if (promptStatus === 'available' && structuredPrompt) {
    const res = await plugin.generate({ prompt: structuredPrompt, requestId });
    return { text: res.text, via: 'android-prompt' };
  }
  if (baseLang === 'en') {
    const fallback = await legacyAndroidPlugin.summarize({ text, language: 'en' });
    return { text: fallback.summary, via: 'android-summarizer' };
  }
  throw new Error('ai_device_unavailable');
}

async function generateOnAndroidPrompt(
  prompt: string,
  requestId?: string,
): Promise<string> {
  const res = await activeAndroidPlugin().generate({ prompt, requestId });
  return res.text;
}

export { promptWithChromeAI, summarizeWithChromeAI };
void probeLocalAICapabilities;
void downloadAndroidAIModel;
void cancelAndroidAIRequest;
void generateOnAndroidPrompt;
