import type { TTSProviderConfig, TTSScenarioId } from '../../types/news';

export interface TTSScenarioMeta {
  id: TTSScenarioId;
  defaultSpeed: number;
}

export const TTS_SCENARIOS: Record<TTSScenarioId, TTSScenarioMeta> = {
  article: { id: 'article', defaultSpeed: 1 },
  briefing: { id: 'briefing', defaultSpeed: 1.05 },
  focus: { id: 'focus', defaultSpeed: 0.92 },
};

export const DEFAULT_TTS_CONFIG: TTSProviderConfig = {
  provider: 'system',
  model: 'system',
  voice: 'default',
  scenarios: {
    article: { model: 'system', voice: 'default', speed: 1 },
    briefing: { model: 'system', voice: 'default', speed: 1.05 },
    focus: { model: 'system', voice: 'default', speed: 0.92 },
  },
};

/**
 * Normalizes any legacy (pre-0.8.0) TTS config to the local system voice only,
 * dropping retired cloud TTS providers, API keys, and custom endpoints.
 */
export function migrateTTSConfig(config?: Partial<TTSProviderConfig> | null): TTSProviderConfig {
  const clampSpeed = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0.75, Math.min(1.6, value))
      : fallback;

  return {
    provider: 'system',
    model: 'system',
    voice: 'default',
    scenarios: {
      article: { model: 'system', voice: 'default', speed: clampSpeed(config?.scenarios?.article?.speed, 1) },
      briefing: { model: 'system', voice: 'default', speed: clampSpeed(config?.scenarios?.briefing?.speed, 1.05) },
      focus: { model: 'system', voice: 'default', speed: clampSpeed(config?.scenarios?.focus?.speed, 0.92) },
    },
  };
}
