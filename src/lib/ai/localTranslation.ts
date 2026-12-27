import { Capacitor, registerPlugin } from '@capacitor/core';
import { translateWithChromeAI } from './chromeBuiltinAI';

export interface LocalTranslationPlugin {
  translate(options: {
    texts: string[];
    sourceLanguage?: string;
    targetLanguage?: string;
  }): Promise<{ texts: string[] }>;
}

const LocalTranslation = registerPlugin<LocalTranslationPlugin>('LocalTranslation');

const BATCH_SIZE = 25;

let pluginOverride: LocalTranslationPlugin | null = null;

export function setLocalTranslationPluginForTests(plugin: LocalTranslationPlugin | null): void {
  pluginOverride = plugin;
}

export async function translateText(
  texts: string[],
  sourceLanguage = 'en',
  targetLanguage = 'de',
): Promise<string[]> {
  if (texts.length === 0 || sourceLanguage.trim().toLowerCase() === targetLanguage.trim().toLowerCase()) {
    return [...texts];
  }
  // On desktop web (Chrome/Edge), prefer local Built-in Translator API when already available.
  if (!pluginOverride && Capacitor.getPlatform() !== 'android') {
    const out: string[] = [];
    let allLocal = true;
    for (const item of texts) {
      if (!item.trim()) {
        out.push(item);
        continue;
      }
      const translated = await translateWithChromeAI(item, sourceLanguage, targetLanguage);
      if (translated === null) {
        allLocal = false;
        break;
      }
      out.push(translated);
    }
    if (allLocal) return out;
  }

  const plugin = pluginOverride ?? LocalTranslation;
  const result: string[] = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const translated = await plugin.translate({
      texts: texts.slice(start, start + BATCH_SIZE),
      sourceLanguage,
      targetLanguage,
    });
    result.push(...translated.texts);
  }
  return result;
}

export async function translateToGerman(texts: string[], sourceLanguage = 'en'): Promise<string[]> {
  return translateText(texts, sourceLanguage, 'de');
}
