import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bot, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AIMode, AIProviderConfig, AIProviderId, AppLanguage } from '../../types/news';
import {
  AI_FALLBACK_MODELS_UPDATED_AT,
  AI_PROVIDERS,
  getAIConsent,
  grantAIConsent,
  revokeAIConsent,
  testAIConnection,
} from '../../lib/ai/aiClient';
import { CUSTOM_ENDPOINT_PRESETS, validateCustomAIEndpoint } from '../../lib/ai/customEndpoint';
import { fetchProviderModels, type DiscoveredModel, type ModelTier } from '../../lib/ai/modelDiscovery';
import { useI18n } from '../../lib/i18n/i18n';
import { localAIAvailable } from '../../lib/ai/localAI';
import { resolveSummaryStyle, SUMMARY_STYLES } from '../../lib/ai/summaryStyles';

interface SettingsAISectionProps {
  aiConfig: AIProviderConfig;
  onUpdateAIConfig: (config: AIProviderConfig) => void;
  onResetAlgorithm: () => void;
  /** Set on Android when the secure key store is unavailable. */
  secretStorageError?: boolean;
}

const SECTION_COPY: Record<AppLanguage, {
  modeLabel: string;
  modeAuto: string;
  modeBest: string;
  modeOff: string;
  loadModels: string;
  loadingModels: string;
  modelsFallbackNote: (date: string) => string;
  modelsLoadError: string;
  tierFast: string;
  tierBalanced: string;
  tierBest: string;
  consentTitle: string;
  consentBody: (path: string) => string;
  consentPathDirect: string;
  consentPathProxy: string;
  consentGrant: string;
  consentRevoke: string;
  consentGranted: string;
  sessionOnly: string;
  endpointPresets: string;
  endpointLabel: string;
  allowLanHttp: string;
  androidLocalhostHint: string;
}> = {
  de: {
    modeLabel: 'KI-Modus',
    modeAuto: 'Automatisch (privat)',
    modeBest: 'Beste Qualität (Opt-in)',
    modeOff: 'Aus (nur extraktiv)',
    loadModels: 'Modelle laden',
    loadingModels: 'Lade Modelle…',
    modelsFallbackNote: d => `Lokale Standardliste (Stand ${d})`,
    modelsLoadError: 'Modellliste konnte nicht geladen werden – Standardliste aktiv.',
    tierFast: 'Schnell & günstig',
    tierBalanced: 'Ausgewogen',
    tierBest: 'Beste Qualität',
    consentTitle: 'Zustimmung zur Datenübertragung',
    consentBody: p => `Gesendet werden nur Titel, gekürzter Artikeltext (max. 6.000 Zeichen) und deine Frage. Weg: ${p}.`,
    consentPathDirect: 'direkt zum Anbieter',
    consentPathProxy: 'über OpenNews-Server-Proxy (kein Log, kein Speicher)',
    consentGrant: 'Übertragung erlauben',
    consentRevoke: 'Zustimmung widerrufen',
    consentGranted: 'Zustimmung aktiv',
    sessionOnly: 'Schlüssel nur für diese Sitzung merken',
    endpointPresets: 'Endpunkt-Vorlagen',
    endpointLabel: 'Eigener Endpunkt (URL)',
    allowLanHttp: 'Privates Heimnetz-HTTP auf Android erlauben (Warnung: unverschlüsselt im WLAN)',
    androidLocalhostHint: 'Hinweis: Auf Android zeigt localhost auf das Telefon selbst. Nutze eine LAN- oder HTTPS-Adresse.',
  },
  en: {
    modeLabel: 'AI mode',
    modeAuto: 'Automatic (private)',
    modeBest: 'Best quality (opt-in)',
    modeOff: 'Off (extractive only)',
    loadModels: 'Load models',
    loadingModels: 'Loading models…',
    modelsFallbackNote: d => `Local default list (${d})`,
    modelsLoadError: 'Could not fetch model list — showing default list.',
    tierFast: 'Fast & affordable',
    tierBalanced: 'Balanced',
    tierBest: 'Best quality',
    consentTitle: 'Data transfer consent',
    consentBody: p => `Only title, truncated article text (max 6,000 chars), and your question are sent. Route: ${p}.`,
    consentPathDirect: 'direct to provider',
    consentPathProxy: 'via OpenNews server proxy (no logging, no storage)',
    consentGrant: 'Allow transfer',
    consentRevoke: 'Revoke consent',
    consentGranted: 'Consent active',
    sessionOnly: 'Keep key for this session only',
    endpointPresets: 'Endpoint presets',
    endpointLabel: 'Custom endpoint (URL)',
    allowLanHttp: 'Allow private LAN HTTP on Android (warning: unencrypted on Wi-Fi)',
    androidLocalhostHint: 'Note: On Android, localhost points to the phone itself. Use a LAN or HTTPS address.',
  },
  fr: {
    modeLabel: 'Mode IA',
    modeAuto: 'Automatique (privé)',
    modeBest: 'Meilleure qualité (opt-in)',
    modeOff: 'Désactivé (extrait seul)',
    loadModels: 'Charger les modèles',
    loadingModels: 'Chargement…',
    modelsFallbackNote: d => `Liste hors ligne (${d})`,
    modelsLoadError: 'Liste des modèles indisponible — liste locale affichée.',
    tierFast: 'Rapide & économe',
    tierBalanced: 'Équilibré',
    tierBest: 'Meilleure qualité',
    consentTitle: 'Consentement de transfert',
    consentBody: p => `Seuls le titre, le texte tronqué (6 000 car. max) et la question sont envoyés. Voie : ${p}.`,
    consentPathDirect: 'directement au fournisseur',
    consentPathProxy: 'via le proxy OpenNews (sans journal ni stockage)',
    consentGrant: 'Autoriser le transfert',
    consentRevoke: 'Révoquer',
    consentGranted: 'Consentement actif',
    sessionOnly: 'Mémoriser la clé pour cette session uniquement',
    endpointPresets: 'Modèles d’endpoint',
    endpointLabel: 'Endpoint personnalisé (URL)',
    allowLanHttp: 'Autoriser HTTP LAN privé sur Android (non chiffré)',
    androidLocalhostHint: 'Sur Android, localhost désigne le téléphone lui-même.',
  },
  es: {
    modeLabel: 'Modo IA',
    modeAuto: 'Automática (privada)',
    modeBest: 'Mejor calidad (opt-in)',
    modeOff: 'Desactivada (solo extracto)',
    loadModels: 'Cargar modelos',
    loadingModels: 'Cargando…',
    modelsFallbackNote: d => `Lista sin conexión (${d})`,
    modelsLoadError: 'No se pudo cargar la lista — usando lista local.',
    tierFast: 'Rápido y económico',
    tierBalanced: 'Equilibrado',
    tierBest: 'Mejor calidad',
    consentTitle: 'Consentimiento de transferencia',
    consentBody: p => `Solo se envían el título, texto recortado (máx. 6000 car.) y tu pregunta. Vía: ${p}.`,
    consentPathDirect: 'directo al proveedor',
    consentPathProxy: 'vía proxy de OpenNews (sin registro)',
    consentGrant: 'Permitir envío',
    consentRevoke: 'Revocar',
    consentGranted: 'Consentimiento activo',
    sessionOnly: 'Recordar clave solo en esta sesión',
    endpointPresets: 'Plantillas de endpoint',
    endpointLabel: 'Endpoint personalizado (URL)',
    allowLanHttp: 'Permitir HTTP LAN privado en Android (sin cifrar)',
    androidLocalhostHint: 'En Android, localhost apunta al propio teléfono.',
  },
  it: {
    modeLabel: 'Modalità IA',
    modeAuto: 'Automatico (privato)',
    modeBest: 'Qualità migliore (opt-in)',
    modeOff: 'Disattivata (solo estratto)',
    loadModels: 'Carica modelli',
    loadingModels: 'Caricamento…',
    modelsFallbackNote: d => `Elenco offline (${d})`,
    modelsLoadError: 'Elenco modelli non disponibile — uso elenco locale.',
    tierFast: 'Veloce ed economico',
    tierBalanced: 'Bilanciato',
    tierBest: 'Qualità migliore',
    consentTitle: 'Consenso al trasferimento',
    consentBody: p => `Vengono inviati solo titolo, testo troncato (max 6.000 car.) e domanda. Percorso: ${p}.`,
    consentPathDirect: 'direttamente al provider',
    consentPathProxy: 'tramite proxy OpenNews (nessun log)',
    consentGrant: 'Consenti invio',
    consentRevoke: 'Revoca',
    consentGranted: 'Consenso attivo',
    sessionOnly: 'Ricorda chiave solo per questa sessione',
    endpointPresets: 'Preset endpoint',
    endpointLabel: 'Endpoint personalizzato (URL)',
    allowLanHttp: 'Consenti HTTP LAN privato su Android (non crittografato)',
    androidLocalhostHint: 'Su Android, localhost punta al telefono stesso.',
  },
  pt: {
    modeLabel: 'Modo IA',
    modeAuto: 'Automática (privada)',
    modeBest: 'Melhor qualidade (opt-in)',
    modeOff: 'Desativada (apenas extrato)',
    loadModels: 'Carregar modelos',
    loadingModels: 'A carregar…',
    modelsFallbackNote: d => `Lista offline (${d})`,
    modelsLoadError: 'Não foi possível carregar a lista — a usar lista local.',
    tierFast: 'Rápido e económico',
    tierBalanced: 'Equilibrado',
    tierBest: 'Melhor qualidade',
    consentTitle: 'Consentimento de transferência',
    consentBody: p => `Apenas título, texto truncado (máx. 6000 car.) e pergunta são enviados. Via: ${p}.`,
    consentPathDirect: 'direto ao fornecedor',
    consentPathProxy: 'via proxy OpenNews (sem registo)',
    consentGrant: 'Permitir envio',
    consentRevoke: 'Revogar',
    consentGranted: 'Consentimento ativo',
    sessionOnly: 'Guardar chave apenas nesta sessão',
    endpointPresets: 'Modelos de endpoint',
    endpointLabel: 'Endpoint personalizado (URL)',
    allowLanHttp: 'Permitir HTTP LAN privado no Android (não encriptado)',
    androidLocalhostHint: 'No Android, localhost aponta para o próprio telefone.',
  },
};

export const SettingsAISection: React.FC<SettingsAISectionProps> = ({
  aiConfig,
  onUpdateAIConfig,
  onResetAlgorithm,
  secretStorageError = false,
}) => {
  const { t, lang } = useI18n();
  const copy = SECTION_COPY[lang] ?? SECTION_COPY.de;
  const isAndroid = Capacitor.getPlatform() === 'android';
  const [showAISetup, setShowAISetup] = useState(
    Boolean(aiConfig.apiKey) || aiConfig.provider === 'device' || aiConfig.provider === 'custom',
  );
  const [showAIKey, setShowAIKey] = useState(false);
  const [aiTestStatus, setAiTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingAI, setTestingAI] = useState(false);
  const [deviceAvailable, setDeviceAvailable] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<DiscoveredModel[] | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState('');
  const [consentGranted, setConsentGranted] = useState(() => Boolean(getAIConsent(aiConfig.provider)));

  useEffect(() => {
    let active = true;
    void localAIAvailable(lang).then(value => { if (active) setDeviceAvailable(value); });
    return () => { active = false; };
  }, [lang]);

  useEffect(() => {
    setConsentGranted(Boolean(getAIConsent(aiConfig.provider)));
    setDiscoveredModels(null);
    setModelsError('');
  }, [aiConfig.provider]);

  const activeProviderMeta =
    AI_PROVIDERS.find((p) => p.id === aiConfig.provider) || AI_PROVIDERS[0];

  const isProxyPath = !isAndroid && aiConfig.provider === 'openai';
  const endpointValidation = aiConfig.provider === 'custom'
    ? validateCustomAIEndpoint(aiConfig.customEndpoint ?? '', {
      isAndroid,
      allowLanHttpOnAndroid: aiConfig.allowLanHttpOnAndroid,
    })
    : null;

  const tierLabel = (tier?: ModelTier): string | null => {
    if (tier === 'fast') return copy.tierFast;
    if (tier === 'balanced') return copy.tierBalanced;
    if (tier === 'best') return copy.tierBest;
    return null;
  };

  const handleProviderChange = (providerId: AIProviderId) => {
    const meta = AI_PROVIDERS.find((p) => p.id === providerId);
    onUpdateAIConfig({
      ...aiConfig,
      provider: providerId,
      apiKey: '',
      model: meta?.models[0]?.id || '',
    });
    setAiTestStatus(null);
  };

  const handleLoadModels = async () => {
    setLoadingModels(true);
    setModelsError('');
    try {
      const models = await fetchProviderModels(aiConfig.provider, aiConfig.apiKey, aiConfig.customEndpoint);
      if (models.length > 0) setDiscoveredModels(models);
      else setModelsError(copy.modelsLoadError);
    } catch {
      setModelsError(copy.modelsLoadError);
    } finally {
      setLoadingModels(false);
    }
  };

  const handleTestAI = async () => {
    setTestingAI(true);
    setAiTestStatus(null);
    const res = await testAIConnection(aiConfig, lang);
    setAiTestStatus(res);
    setTestingAI(false);
  };

  const modelChoices: DiscoveredModel[] = discoveredModels ?? activeProviderMeta.models;

  return (
    <>
      <section className="settings-group space-y-3 p-5" aria-labelledby="personalization-heading">
        <h2 id="personalization-heading" className="text-base font-bold text-[var(--ink)]">{t('aiLocalRecTitle')}</h2>
        <p className="text-sm leading-relaxed text-[var(--muted)]">{t('aiLocalRecDesc')}</p>
        <button type="button" className="choice-pill min-h-[44px]" onClick={onResetAlgorithm}>
          {t('aiResetAlgorithm')}
        </button>
      </section>

      <div className="liquid-glass rounded-[26px] p-5 space-y-5">
        {secretStorageError && (
          <p
            role="alert"
            data-testid="secret-storage-warning"
            className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-400"
          >
            {t('secretStorageErrorWarning')}
          </p>
        )}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-500">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">{t('aiByokTitle')}</h2>
            <p className="text-xs text-[var(--muted)]">{t('aiByokSubtitle')}</p>
          </div>
        </div>

        <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[var(--ink)]">
          <span>{copy.modeLabel}</span>
          <select
            data-testid="ai-mode-select"
            className="preference-input min-h-[44px]"
            value={aiConfig.mode ?? 'auto-private'}
            onChange={event => onUpdateAIConfig({ ...aiConfig, mode: event.target.value as AIMode })}
          >
            <option value="auto-private">{copy.modeAuto}</option>
            <option value="best-quality">{copy.modeBest}</option>
            <option value="off">{copy.modeOff}</option>
          </select>
        </label>

        <p className="text-sm leading-relaxed text-[var(--muted)]">{t('aiByokRecommended')}</p>

        <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[var(--ink)]">
          <span>{t('aiDefaultStyleLabel')}</span>
          <select
            className="preference-input min-h-[44px]"
            value={resolveSummaryStyle(aiConfig.summaryStyle)}
            onChange={event => onUpdateAIConfig({ ...aiConfig, summaryStyle: resolveSummaryStyle(event.target.value) })}
          >
            {Object.entries(SUMMARY_STYLES).map(([id, preset]) => (
              <option key={id} value={id}>{preset.label}</option>
            ))}
          </select>
        </label>

        {!deviceAvailable && <p className="text-xs text-[var(--muted)]">{t('aiDeviceUnavailable')}</p>}

        {!showAISetup && (
          <button className="choice-pill min-h-[44px]" type="button" onClick={() => setShowAISetup(true)}>
            {t('aiConnectProvider')}
          </button>
        )}

        {showAISetup && (
          <div className="space-y-4 border-t border-[var(--line)] pt-4">
            <div>
              <label htmlFor="ai-provider" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                {t('aiSelectProvider')}
              </label>
              <select
                id="ai-provider"
                value={aiConfig.provider}
                onChange={(e) => handleProviderChange(e.target.value as AIProviderId)}
                className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm font-medium text-[var(--ink)]"
              >
                {AI_PROVIDERS.filter(provider => provider.id !== 'device' || deviceAvailable || aiConfig.provider === 'device').map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {activeProviderMeta.docsHint}
              </p>
            </div>

            {aiConfig.provider === 'custom' && (
              <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--panel-2,var(--control))]/50 p-3.5">
                <p className="text-xs font-semibold text-[var(--ink)]">{copy.endpointPresets}</p>
                <div className="flex flex-wrap gap-2">
                  {CUSTOM_ENDPOINT_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      data-endpoint-preset={preset.id}
                      onClick={() => onUpdateAIConfig({
                        ...aiConfig,
                        customEndpoint: preset.desktopUrl,
                        model: preset.defaultModel,
                      })}
                      className="choice-pill min-h-[40px] text-xs"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[var(--muted)]">{copy.endpointLabel}</span>
                  <input
                    id="ai-custom-endpoint"
                    data-testid="ai-custom-endpoint"
                    type="url"
                    value={aiConfig.customEndpoint ?? ''}
                    onChange={e => onUpdateAIConfig({ ...aiConfig, customEndpoint: e.target.value })}
                    className="preference-input min-h-[44px] w-full"
                    placeholder="http://localhost:11434/v1/chat/completions"
                  />
                </label>
                {isAndroid && (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--muted)]">{copy.androidLocalhostHint}</p>
                    <label className="flex items-start gap-2 text-xs text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={Boolean(aiConfig.allowLanHttpOnAndroid)}
                        onChange={e => onUpdateAIConfig({ ...aiConfig, allowLanHttpOnAndroid: e.target.checked })}
                        className="mt-0.5"
                      />
                      <span>{copy.allowLanHttp}</span>
                    </label>
                  </div>
                )}
                {endpointValidation?.warning && (
                  <p role="status" className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    {endpointValidation.warning}
                  </p>
                )}
                {!isAndroid && (
                  <p className="text-[11px] text-[var(--muted)]">
                    {CUSTOM_ENDPOINT_PRESETS.find(p => aiConfig.customEndpoint?.includes('1234') ? p.id === 'lmstudio' : p.id === 'ollama')?.corsHint}
                  </p>
                )}
              </div>
            )}

            {aiConfig.provider !== 'device' && (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="ai-model" className="block text-sm font-medium">{t('aiModelIdLabel')}</label>
                    <button
                      type="button"
                      data-testid="ai-load-models"
                      disabled={loadingModels}
                      onClick={() => void handleLoadModels()}
                      className="choice-pill inline-flex min-h-[38px] items-center gap-1.5 px-3 text-xs"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingModels ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>{loadingModels ? copy.loadingModels : copy.loadModels}</span>
                    </button>
                  </div>
                  <input
                    id="ai-model"
                    value={aiConfig.model}
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => {
                      onUpdateAIConfig({ ...aiConfig, model: e.target.value });
                      setAiTestStatus(null);
                    }}
                    className="preference-input min-h-[44px] w-full"
                  />
                  {modelsError && <p className="text-xs text-[var(--muted)]">{modelsError}</p>}
                  {!discoveredModels && (
                    <p className="text-[11px] text-[var(--muted)]">{copy.modelsFallbackNote(AI_FALLBACK_MODELS_UPDATED_AT)}</p>
                  )}
                  <div className="flex flex-wrap gap-2" aria-label={t('aiModelSuggestions')}>
                    {modelChoices.slice(0, 12).map((model) => {
                      const badge = tierLabel(model.tier);
                      return (
                        <button
                          key={model.id}
                          type="button"
                          aria-pressed={aiConfig.model === model.id}
                          className="choice-pill min-h-[44px]"
                          onClick={() => {
                            onUpdateAIConfig({ ...aiConfig, model: model.id });
                            setAiTestStatus(null);
                          }}
                        >
                          <span>{model.label}</span>
                          {badge && <span className="ml-1.5 text-[10px] font-bold opacity-80">· {badge}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="ai-apikey" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                    {t('aiApiKeyLabel')}
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="pointer-events-none absolute left-3.5 z-10 h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                    <input
                      id="ai-apikey"
                      type={showAIKey ? 'text' : 'password'}
                      value={aiConfig.apiKey}
                      onChange={(e) => onUpdateAIConfig({ ...aiConfig, apiKey: e.target.value })}
                      placeholder={activeProviderMeta.keyPlaceholder}
                      className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] pl-10 pr-12 text-sm text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAIKey((s) => !s)}
                      aria-label={showAIKey ? t('aiHideKey') : t('aiShowKey')}
                      className="absolute right-0.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      {showAIKey ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {!isAndroid && (
                    <label className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
                      <input
                        type="checkbox"
                        checked={aiConfig.sessionOnlyKey !== false}
                        onChange={e => onUpdateAIConfig({ ...aiConfig, sessionOnlyKey: e.target.checked })}
                      />
                      <span>{copy.sessionOnly}</span>
                    </label>
                  )}
                </div>

                <div
                  data-testid="ai-consent-card"
                  className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--panel-2,var(--control))]/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                      <ShieldCheck size={14} aria-hidden="true" />
                      {copy.consentTitle}
                    </span>
                    {consentGranted && (
                      <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300">
                        {copy.consentGranted}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {copy.consentBody(isProxyPath ? copy.consentPathProxy : copy.consentPathDirect)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {!consentGranted ? (
                      <button
                        type="button"
                        data-testid="ai-consent-grant"
                        onClick={() => {
                          grantAIConsent(aiConfig.provider, { path: isProxyPath ? 'server' : 'direct', maxChars: 6000 });
                          setConsentGranted(true);
                        }}
                        className="primary-action min-h-[40px] px-4 text-xs"
                      >
                        {copy.consentGrant}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="ai-consent-revoke"
                        onClick={() => {
                          revokeAIConsent(aiConfig.provider);
                          setConsentGranted(false);
                        }}
                        className="choice-pill min-h-[40px] px-4 text-xs"
                      >
                        {copy.consentRevoke}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleTestAI}
                disabled={testingAI}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)] transition hover:opacity-90 active:scale-95 disabled:opacity-60"
              >
                {testingAI ? t('aiTestingConnection') : t('aiTestConnection')}
              </button>
              {aiTestStatus && (
                <span
                  data-testid="ai-test-status"
                  className={`text-xs font-semibold ${
                    aiTestStatus.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {aiTestStatus.message}
                </span>
              )}
            </div>

            <div className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-2">
              <div className="flex min-h-[44px] items-center justify-between gap-4 py-2">
                <span className="text-sm font-medium text-[var(--ink)]">
                  {t('aiAutoSummarize')}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={aiConfig.autoSummarize}
                  aria-label={t('aiAutoSummarize')}
                  onClick={() => onUpdateAIConfig({ ...aiConfig, autoSummarize: !aiConfig.autoSummarize })}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    aiConfig.autoSummarize ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      aiConfig.autoSummarize ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        )}
        <p className="text-xs leading-relaxed text-[var(--muted)] border-t border-[var(--line)] pt-3">
          {t('aiPrivacyNote')}
        </p>
      </div>
    </>
  );
};
