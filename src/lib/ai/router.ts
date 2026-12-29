import type {
  AIAvailability,
  AICapability,
  AIExecutionLocation,
  AIMode,
  AIProvenance,
  AIProviderConfig,
  AppLanguage,
} from '../../types/news';

export type AIRouterProviderId =
  | 'litert-lm'
  | 'android-nano'
  | 'chrome-builtin'
  | 'extractive'
  | 'system-tts'
  | 'none';

export type AIRouterPlatform = 'android' | 'web' | 'ios';

export interface ProviderCapabilityMatrix {
  litertLm?: Partial<Record<AICapability, AIAvailability>>;
  androidNano?: Partial<Record<AICapability, AIAvailability>>;
  chromeBuiltin?: Partial<Record<AICapability, AIAvailability>>;
}

export interface RouterInput {
  capability: AICapability;
  language: AppLanguage;
  platform: AIRouterPlatform;
  mode: AIMode;
  config: AIProviderConfig;
  availability?: ProviderCapabilityMatrix;
}

export interface RouterDecision {
  providerId: AIRouterProviderId;
  where: AIExecutionLocation | 'none';
  availability: AIAvailability;
  reason: string;
  requiresDownload: boolean;
  fallbackChain: AIRouterProviderId[];
}

const EXTRACTIVE_CAPABILITIES = new Set<AICapability>([
  'summarize',
  'whatsNew',
  'comparePerspectives',
  'embed',
]);

const LITERT_CAPABILITIES = new Set<AICapability>([
  'summarize',
  'explainTerm',
  'askStory',
  'comparePerspectives',
  'whatsNew',
  'briefing',
]);

const CHROME_BUILTIN_CAPABILITIES = new Set<AICapability>([
  'summarize',
  'translate',
  'detectLanguage',
  'explainTerm',
  'askStory',
  'comparePerspectives',
  'whatsNew',
  'briefing',
]);

const ANDROID_NANO_CAPABILITIES = new Set<AICapability>([
  'summarize',
  'explainTerm',
  'askStory',
  'comparePerspectives',
  'whatsNew',
  'briefing',
  'embed',
]);

function candidateAvailability(
  id: AIRouterProviderId,
  input: RouterInput,
): { status: AIAvailability; requiresDownload: boolean; reason: string } {
  const { capability, platform, availability } = input;

  if (id === 'system-tts') {
    return capability === 'speak'
      ? { status: 'available', requiresDownload: false, reason: 'System-TTS verfügbar' }
      : { status: 'unavailable', requiresDownload: false, reason: 'Nur für Vorlesen' };
  }

  if (id === 'extractive') {
    return EXTRACTIVE_CAPABILITIES.has(capability)
      ? { status: 'available', requiresDownload: false, reason: 'Lokaler Auszug ohne KI' }
      : { status: 'unavailable', requiresDownload: false, reason: 'Kein extraktiver Fallback verfügbar' };
  }

  if (id === 'litert-lm') {
    if (!LITERT_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, reason: 'Nicht unterstützt' };
    }
    const status = availability?.litertLm?.[capability] ?? 'unavailable';
    return {
      status,
      requiresDownload: status === 'downloadable',
      reason: status === 'available'
        ? 'Lokales LiteRT-LM-Modell auf dem Gerät'
        : status === 'downloadable'
          ? 'Modell-Download verfügbar'
          : status === 'downloading'
            ? 'Modell wird heruntergeladen'
            : 'Kein LiteRT-LM-Modell geladen',
    };
  }

  if (id === 'android-nano') {
    if (platform !== 'android' || !ANDROID_NANO_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, reason: 'Nicht auf dieser Plattform' };
    }
    const status = availability?.androidNano?.[capability] ?? 'unavailable';
    return {
      status,
      requiresDownload: status === 'downloadable',
      reason: status === 'available'
        ? 'Gemini Nano auf dem Gerät'
        : status === 'downloadable'
          ? 'Modell-Download erforderlich'
          : status === 'downloading'
            ? 'Modell wird heruntergeladen'
            : 'Gemini Nano nicht verfügbar',
    };
  }

  if (id === 'chrome-builtin') {
    if (platform !== 'web' || !CHROME_BUILTIN_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, reason: 'Nicht in dieser Umgebung' };
    }
    const status = availability?.chromeBuiltin?.[capability] ?? 'unavailable';
    return {
      status,
      requiresDownload: status === 'downloadable',
      reason: status === 'available'
        ? 'Browser-KI auf dem Gerät'
        : status === 'downloadable'
          ? 'Browser-Modell-Download erforderlich'
          : status === 'downloading'
            ? 'Browser-Modell wird geladen'
            : 'Browser-KI nicht verfügbar',
    };
  }

  return { status: 'unavailable', requiresDownload: false, reason: 'KI deaktiviert' };
}

/**
 * Resolves the optimal local AI provider for a capability. OpenNews 0.8.0+ runs
 * all AI strictly on-device with zero third-party cloud transfers.
 *
 * Precedence (`auto-private`):
 *   litert-lm → android-nano → chrome-builtin → extractive
 */
export function resolveProviderForCapability(input: RouterInput): RouterDecision {
  if (input.capability === 'speak') {
    return {
      providerId: 'system-tts',
      where: 'device',
      availability: 'available',
      reason: 'System-TTS verfügbar',
      requiresDownload: false,
      fallbackChain: ['system-tts'],
    };
  }

  if (input.mode === 'off') {
    const canExtract = EXTRACTIVE_CAPABILITIES.has(input.capability);
    return {
      providerId: canExtract ? 'extractive' : 'none',
      where: canExtract ? 'device' : 'none',
      availability: canExtract ? 'available' : 'unavailable',
      reason: canExtract ? 'KI aus · lokaler Auszug' : 'KI ist ausgeschaltet',
      requiresDownload: false,
      fallbackChain: canExtract ? ['extractive'] : [],
    };
  }

  const order: AIRouterProviderId[] = ['litert-lm', 'android-nano', 'chrome-builtin', 'extractive'];
  const fallbackChain: AIRouterProviderId[] = [];
  let downloadableCandidate: RouterDecision | null = null;

  for (const id of order) {
    const info = candidateAvailability(id, input);
    if (info.status === 'available') {
      fallbackChain.push(id);
    } else if (info.requiresDownload && !downloadableCandidate) {
      downloadableCandidate = {
        providerId: id,
        where: 'device',
        availability: info.status,
        reason: info.reason,
        requiresDownload: true,
        fallbackChain: [],
      };
    }
  }

  if (fallbackChain.length > 0) {
    const chosen = fallbackChain[0];
    const info = candidateAvailability(chosen, input);
    return {
      providerId: chosen,
      where: 'device',
      availability: info.status,
      reason: info.reason,
      requiresDownload: false,
      fallbackChain,
    };
  }

  if (downloadableCandidate) {
    return downloadableCandidate;
  }

  return {
    providerId: 'none',
    where: 'none',
    availability: 'unavailable',
    reason: 'Kein lokales KI-Modell verfügbar',
    requiresDownload: false,
    fallbackChain: [],
  };
}

export function buildProvenance(params: {
  providerId: string;
  providerLabel: string;
  where?: AIExecutionLocation;
  model?: string;
  path?: 'device';
}): AIProvenance {
  return {
    providerId: params.providerId,
    providerLabel: params.providerLabel,
    where: 'device',
    ...(params.model ? { model: params.model } : {}),
    path: 'device',
    generatedAt: new Date().toISOString(),
  };
}
