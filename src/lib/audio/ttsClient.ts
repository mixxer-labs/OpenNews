import type { AppLanguage, TTSProviderConfig, TTSScenarioId } from '../../types/news';
import {
  DEFAULT_TTS_CONFIG,
  migrateTTSConfig,
  TTS_SCENARIOS,
  type TTSScenarioMeta,
} from './ttsConfig';

export {
  DEFAULT_TTS_CONFIG,
  migrateTTSConfig,
  TTS_SCENARIOS,
  type TTSScenarioMeta,
};

export function normalizeTTSConfig(raw?: Partial<TTSProviderConfig> | null): TTSProviderConfig {
  return migrateTTSConfig(raw);
}

/**
 * Splits long text into short sentence chunks (<= maxLen) to prevent Chrome's
 * 15-second SpeechSynthesisUtterance hang bug.
 */
export function splitSpeechChunks(rawText: string, maxLen = 180): string[] {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = normalized.split(/(?<=[.!?…])\s+/u).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      flush();
      const words = sentence.split(/\s+/);
      for (const word of words) {
        if (!current) {
          current = word;
        } else if (current.length + 1 + word.length <= maxLen) {
          current += ` ${word}`;
        } else {
          flush();
          current = word;
        }
      }
      flush();
    } else if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxLen) {
      current += ` ${sentence}`;
    } else {
      flush();
      current = sentence;
    }
  }
  flush();
  return chunks;
}

export function getTTSSampleText(lang: AppLanguage, scenario: TTSScenarioId): string {
  const samples: Record<AppLanguage, Record<TTSScenarioId, string>> = {
    de: {
      article: 'Willkommen bei OpenNews. So klingen deine Artikel beim entspannten Vorlesen.',
      briefing: 'Guten Morgen! Hier ist dein kompakter Tagesüberblick aus deinen wichtigsten Quellen.',
      focus: 'Lehne dich zurück. OpenNews liest dir diesen Beitrag in ruhigem Tempo vor.',
    },
    en: {
      article: 'Welcome to OpenNews. This is how your articles sound when read aloud.',
      briefing: 'Good morning! Here is your concise daily briefing from your selected sources.',
      focus: 'Sit back and relax. OpenNews reads this story at a calm evening pace.',
    },
    fr: {
      article: 'Bienvenue sur OpenNews. Voici la voix utilisée pour lire vos articles.',
      briefing: 'Bonjour ! Voici votre synthèse quotidienne issue de vos sources.',
      focus: 'Installez-vous confortablement. OpenNews vous lit cet article à un rythme apaisé.',
    },
    es: {
      article: 'Bienvenido a OpenNews. Así sonarán tus artículos al escucharlos.',
      briefing: '¡Buenos días! Aquí tienes tu resumen diario con lo más relevante de hoy.',
      focus: 'Relájate. OpenNews te lee este artículo a un ritmo tranquilo.',
    },
    it: {
      article: 'Benvenuto su OpenNews. Ecco la voce che leggerà i tuoi articoli.',
      briefing: 'Buongiorno! Ecco la rassegna di oggi dalle tue fonti preferite.',
      focus: 'Rilassati. OpenNews legge questo articolo con un ritmo calmo.',
    },
    pt: {
      article: 'Bem-vindo ao OpenNews. É assim que seus artigos soam na leitura em voz alta.',
      briefing: 'Bom dia! Aqui está o seu resumo diário das principais notícias.',
      focus: 'Relaxe. O OpenNews lê esta matéria em um ritmo tranquilo.',
    },
  };
  return samples[lang]?.[scenario] ?? samples.de.article;
}
