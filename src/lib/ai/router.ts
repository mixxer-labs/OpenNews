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
  | 'android-nano'
  | 'chrome-builtin'
  | 'own-endpoint'
  | 'byok-cloud'
  | 'extractive'
  | 'system-tts'
  | 'none';

export type AIRouterPlatform = 'android' | 'web' | 'ios';

export interface ProviderCapabilityMatrix {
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
  hasCloudConsent?: boolean;
  /** True when user explicitly confirmed a custom endpoint URL (treated separately from third-party cloud). */
  hasCustomEndpointConsent?: boolean;
}

export interface RouterDecision {
  providerId: AIRouterProviderId;
  where: AIExecutionLocation | 'none';
  availability: AIAvailability;
  reason: string;
  requiresDownload: boolean;
  requiresConsent: boolean;
  fallbackChain: AIRouterProviderId[];
}

const EXTRACTIVE_CAPABILITIES = new Set<AICapability>([
  'summarize',
  'whatsNew',
  'comparePerspectives',
  'embed',
]);

const CLOUD_CAPABILITIES = new Set<AICapability>([
  'summarize',
  'translate',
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

export function hasConfiguredOwnEndpoint(config: AIProviderConfig): boolean {
  return config.provider === 'custom' && Boolean(config.customEndpoint?.trim());
}

export function hasConfiguredCloudKey(config: AIProviderConfig): boolean {
  return config.provider !== 'device'
    && config.provider !== 'custom'
    && Boolean(config.apiKey.trim());
}

function whereOf(providerId: AIRouterProviderId): AIExecutionLocation | 'none' {
  switch (providerId) {
    case 'android-nano':
    case 'chrome-builtin':
    case 'extractive':
    case 'system-tts':
      return 'device';
    case 'own-endpoint':
      return 'own-endpoint';
    case 'byok-cloud':
      return 'cloud';
    case 'none':
      return 'none';
  }
}

function candidateAvailability(
  id: AIRouterProviderId,
  input: RouterInput,
): { status: AIAvailability; requiresDownload: boolean; requiresConsent: boolean; reason: string } {
  const { capability, platform, config, availability, hasCloudConsent, hasCustomEndpointConsent } = input;

  if (id === 'system-tts') {
    return capability === 'speak'
      ? { status: 'available', requiresDownload: false, requiresConsent: false, reason: 'System-TTS verfügbar' }
      : { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'Nur für Vorlesen' };
  }

  if (id === 'extractive') {
    return EXTRACTIVE_CAPABILITIES.has(capability)
      ? { status: 'available', requiresDownload: false, requiresConsent: false, reason: 'Lokaler Fallback ohne KI' }
      : { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'Kein extraktiver Fallback verfügbar' };
  }

  if (id === 'android-nano') {
    if (platform !== 'android' || !ANDROID_NANO_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'Nicht auf dieser Plattform' };
    }
    const status = availability?.androidNano?.[capability] ?? 'unavailable';
    return {
      status,
      requiresDownload: status === 'downloadable',
      requiresConsent: false,
      reason: status === 'available' ? 'Gemini Nano auf dem Gerät' : status === 'downloadable' ? 'Modell-Download erforderlich' : status === 'downloading' ? 'Modell wird heruntergeladen' : 'Gemini Nano nicht verfügbar',
    };
  }

  if (id === 'chrome-builtin') {
    if (platform !== 'web' || !CHROME_BUILTIN_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'Nicht in dieser Umgebung' };
    }
    const status = availability?.chromeBuiltin?.[capability] ?? 'unavailable';
    return {
      status,
      requiresDownload: status === 'downloadable',
      requiresConsent: false,
      reason: status === 'available' ? 'Browser-KI auf dem Gerät' : status === 'downloadable' ? 'Browser-Modell-Download erforderlich' : status === 'downloading' ? 'Browser-Modell wird geladen' : 'Browser-KI nicht verfügbar',
    };
  }

  if (id === 'own-endpoint') {
    if (!hasConfiguredOwnEndpoint(config) || !CLOUD_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'Kein eigener Endpunkt eingerichtet' };
    }
    const consentOk = hasCustomEndpointConsent ?? hasCloudConsent ?? false;
    if (!consentOk) {
      return { status: 'unavailable', requiresDownload: false, requiresConsent: true, reason: 'Bestätigung für eigenen Endpunkt erforderlich' };
    }
    return { status: 'available', requiresDownload: false, requiresConsent: false, reason: 'Eigener KI-Endpunkt' };
  }

  if (id === 'byok-cloud') {
    if (!hasConfiguredCloudKey(config) || !CLOUD_CAPABILITIES.has(capability)) {
      return { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'Kein Cloud-API-Schlüssel eingerichtet' };
    }
    if (!hasCloudConsent) {
      return { status: 'unavailable', requiresDownload: false, requiresConsent: true, reason: 'Zustimmung für Cloud-Übertragung erforderlich' };
    }
    return { status: 'available', requiresDownload: false, requiresConsent: false, reason: `Cloud-Anbieter (${config.provider})` };
  }

  return { status: 'unavailable', requiresDownload: false, requiresConsent: false, reason: 'KI deaktiviert' };
}

/**
 * Resolves the optimal AI provider for a given capability, language, platform, and user privacy mode.
 *
 * Precedence:
 * - `auto-private`: android-nano → chrome-builtin → own-endpoint → byok-cloud (with key + consent) → extractive
 * - `best-quality`: byok-cloud (with key + consent) → own-endpoint → android-nano → chrome-builtin → extractive
 * - `off`: extractive / system-tts only
 */
export function resolveProviderForCapability(input: RouterInput): RouterDecision {
  if (input.capability === 'speak') {
    return {
      providerId: 'system-tts',
      where: 'device',
      availability: 'available',
      reason: 'System-TTS verfügbar',
      requiresDownload: false,
      requiresConsent: false,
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
      requiresConsent: false,
      fallbackChain: canExtract ? ['extractive'] : [],
    };
  }

  const order: AIRouterProviderId[] = input.mode === 'best-quality'
    ? ['byok-cloud', 'own-endpoint', 'android-nano', 'chrome-builtin', 'extractive']
    : ['android-nano', 'chrome-builtin', 'own-endpoint', 'byok-cloud', 'extractive'];

  const fallbackChain: AIRouterProviderId[] = [];
  let downloadableCandidate: RouterDecision | null = null;
  let consentCandidate: RouterDecision | null = null;

  for (const id of order) {
    const info = candidateAvailability(id, input);
    if (info.status === 'available') {
      fallbackChain.push(id);
    } else if (info.requiresDownload && !downloadableCandidate) {
      downloadableCandidate = {
        providerId: id,
        where: whereOf(id),
        availability: info.status,
        reason: info.reason,
        requiresDownload: true,
        requiresConsent: false,
        fallbackChain: [],
      };
    } else if (info.requiresConsent && !consentCandidate) {
      consentCandidate = {
        providerId: id,
        where: whereOf(id),
        availability: 'unavailable',
        reason: info.reason,
        requiresDownload: false,
        requiresConsent: true,
        fallbackChain: [],
      };
    }
  }

  if (fallbackChain.length > 0) {
    const chosen = fallbackChain[0];
    const info = candidateAvailability(chosen, input);
    return {
      providerId: chosen,
      where: whereOf(chosen),
      availability: info.status,
      reason: info.reason,
      requiresDownload: false,
      requiresConsent: false,
      fallbackChain,
    };
  }

  if (downloadableCandidate) {
    return downloadableCandidate;
  }
  if (consentCandidate) {
    return consentCandidate;
  }

  return {
    providerId: 'none',
    where: 'none',
    availability: 'unavailable',
    reason: 'Kein passender Anbieter verfügbar',
    requiresDownload: false,
    requiresConsent: false,
    fallbackChain: [],
  };
}

export function buildProvenance(params: {
  providerId: string;
  providerLabel: string;
  where: AIExecutionLocation;
  model?: string;
  path?: 'device' | 'direct' | 'server';
}): AIProvenance {
  return {
    providerId: params.providerId,
    providerLabel: params.providerLabel,
    where: params.where,
    ...(params.model ? { model: params.model } : {}),
    ...(params.path ? { path: params.path } : {}),
    generatedAt: new Date().toISOString(),
  };
}
