export type AIProviderId = 'google' | 'openai' | 'anthropic' | 'mistral' | 'custom' | 'device';

export type AICapability =
  | 'summarize'
  | 'translate'
  | 'detectLanguage'
  | 'explainTerm'
  | 'askStory'
  | 'comparePerspectives'
  | 'whatsNew'
  | 'briefing'
  | 'embed'
  | 'speak';

export type AIAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';

export type AIExecutionLocation = 'device' | 'own-endpoint' | 'cloud';

export type AIMode = 'auto-private' | 'best-quality' | 'off';

export interface AIProvenance {
  providerId: string;
  providerLabel: string;
  where: AIExecutionLocation;
  model?: string;
  path?: 'device' | 'direct' | 'server';
  generatedAt: string;
}

export type SummaryStyle = 'highlights' | 'five-w' | 'plain' | 'english';

export interface AIProviderConfig {
  provider: AIProviderId;
  apiKey: string;
  model: string;
  customEndpoint?: string;
  autoSummarize: boolean;
  summaryStyle?: SummaryStyle;
  mode?: AIMode;
  allowLanHttpOnAndroid?: boolean;
  sessionOnlyKey?: boolean;
}

export type TTSProviderId = 'system' | 'google' | 'openai' | 'elevenlabs' | 'custom';

export type TTSScenarioId = 'article' | 'briefing' | 'focus';

export interface TTSScenarioConfig {
  model?: string;
  voice?: string;
  speed?: number;
  stylePrompt?: string;
}

export interface TTSProviderConfig {
  provider: TTSProviderId;
  apiKey: string;
  model: string;
  voice: string;
  customEndpoint?: string;
  scenarios: Record<TTSScenarioId, TTSScenarioConfig>;
}

export interface AISummaryResult {
  bullets: string[];
  mode: 'ai' | 'local';
  isPreviewOnly?: boolean;
  providerLabel: string;
  generatedAt: string;
  provenance?: AIProvenance;
}
