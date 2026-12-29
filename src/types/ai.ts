export type AIProviderId = 'device';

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

export type AIExecutionLocation = 'device';

export type AIMode = 'auto-private' | 'off';

export interface AIProvenance {
  providerId: string;
  providerLabel: string;
  where: AIExecutionLocation;
  model?: string;
  path?: 'device';
  generatedAt: string;
}

export type SummaryStyle = 'highlights' | 'five-w' | 'plain' | 'english';

export interface AIProviderConfig {
  provider: AIProviderId;
  model: string;
  autoSummarize: boolean;
  summaryStyle?: SummaryStyle;
  mode?: AIMode;
}

export type TTSProviderId = 'system';

export type TTSScenarioId = 'article' | 'briefing' | 'focus';

export interface TTSScenarioConfig {
  model?: string;
  voice?: string;
  speed?: number;
  stylePrompt?: string;
}

export interface TTSProviderConfig {
  provider: TTSProviderId;
  model: string;
  voice: string;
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
