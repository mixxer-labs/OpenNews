import { useCallback, useEffect, useMemo } from 'react';
import { DEFAULT_AI_CONFIG, migrateAIConfig } from '../lib/ai/aiConfig';
import { clearAllAIConsents } from '../lib/ai/aiConsent';
import { DEFAULT_TTS_CONFIG, migrateTTSConfig } from '../lib/audio/ttsConfig';
import type { AIProviderConfig, TTSProviderConfig } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

const LEGACY_SECRET_KEYS = [
  'opennews_web_secret_ai_api_key',
  'opennews_web_secret_tts_api_key',
  'opennews_web_secret_vault_v1',
  'opennews_persist_web_keys',
] as const;

export function useAIConfig() {
  const [storedAIConfig, setAiConfig] = useLocalStorage<AIProviderConfig>('opennews_ai_config', DEFAULT_AI_CONFIG);
  const [storedTTSConfig, setStoredTTSConfig] = useLocalStorage<TTSProviderConfig>(
    'opennews_tts_config',
    DEFAULT_TTS_CONFIG,
  );

  // Purge any leftover pre-0.8.0 BYOK secrets/consents once on mount.
  useEffect(() => {
    try {
      for (const key of LEGACY_SECRET_KEYS) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      }
      clearAllAIConsents();
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }, []);

  const aiConfig = useMemo(() => migrateAIConfig(storedAIConfig as unknown as Record<string, unknown>), [storedAIConfig]);
  const ttsConfig = useMemo(() => migrateTTSConfig(storedTTSConfig), [storedTTSConfig]);

  const updateAIConfig = useCallback((next: AIProviderConfig) => {
    setAiConfig(migrateAIConfig(next as unknown as Record<string, unknown>));
  }, [setAiConfig]);

  const updateTTSConfig = useCallback((next: TTSProviderConfig) => {
    setStoredTTSConfig(migrateTTSConfig(next));
  }, [setStoredTTSConfig]);

  const applySyncedAIConfig = useCallback((next: Partial<AIProviderConfig>) => {
    setAiConfig(migrateAIConfig(next as unknown as Record<string, unknown>));
  }, [setAiConfig]);

  const applySyncedTTSConfig = useCallback((next: Partial<TTSProviderConfig>) => {
    setStoredTTSConfig(migrateTTSConfig(next));
  }, [setStoredTTSConfig]);

  return {
    aiConfig,
    ttsConfig,
    updateAIConfig,
    updateTTSConfig,
    applySyncedAIConfig,
    applySyncedTTSConfig,
  };
}
