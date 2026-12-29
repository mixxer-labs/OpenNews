import type { AIProviderConfig } from '../../types/news';

export const DEFAULT_AI_CONFIG: AIProviderConfig = {
  provider: 'device',
  model: 'local',
  autoSummarize: true,
  mode: 'auto-private',
};

/**
 * Normalizes any legacy (pre-0.8.0) AI config into the local-only schema,
 * dropping retired cloud provider identifiers, API keys, and custom endpoints.
 */
export function migrateAIConfig(config: Partial<AIProviderConfig> | Record<string, unknown> | null | undefined): AIProviderConfig {
  const rec = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>;
  const rawMode = rec.mode;
  const mode: AIProviderConfig['mode'] = rawMode === 'off' ? 'off' : 'auto-private';
  return {
    provider: 'device',
    model: typeof rec.model === 'string' && rec.provider === 'device' && rec.model.trim()
      ? rec.model.trim()
      : 'local',
    autoSummarize: rec.autoSummarize !== false,
    ...(typeof rec.summaryStyle === 'string' ? { summaryStyle: rec.summaryStyle as AIProviderConfig['summaryStyle'] } : {}),
    mode,
  };
}
