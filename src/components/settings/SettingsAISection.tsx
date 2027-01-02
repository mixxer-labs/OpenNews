import React, { useCallback, useEffect, useState } from 'react';
import { Bot, Download, Pause, Play, Trash2, Wifi, X } from 'lucide-react';
import type { AIMode, AIProviderConfig, AppLanguage } from '../../types/news';
import { useI18n } from '../../lib/i18n/i18n';
import { localAIAvailable } from '../../lib/ai/localAI';
import {
  cancelLiteRtDownload,
  deleteLiteRtModel,
  downloadLiteRtModel,
  getLiteRtCapabilities,
  pauseLiteRtDownload,
  type LiteRtDeviceCapabilities,
  type LiteRtDownloadProgress,
} from '../../lib/ai/liteRtLm';
import { formatModelBytes, hasEnoughStorage, type LiteRtModelId } from '../../lib/ai/modelCatalog';
import { triggerHaptic } from '../../lib/platform/haptics';
import { getSummaryStyleLabel, resolveSummaryStyle, SUMMARY_STYLES } from '../../lib/ai/summaryStyles';

interface SettingsAISectionProps {
  aiConfig: AIProviderConfig;
  onUpdateAIConfig: (config: AIProviderConfig) => void;
  onResetAlgorithm: () => void;
}

const SECTION_COPY: Record<AppLanguage, {
  title: string;
  subtitle: string;
  modeLabel: string;
  modeAuto: string;
  modeOff: string;
  deviceReady: string;
  privacyNote: string;
}> = {
  de: {
    title: 'Lokale KI (nur auf dem Gerät)',
    subtitle: 'Zusammenfassungen laufen ohne Cloud, ohne Konto und ohne API-Schlüssel.',
    modeLabel: 'KI-Modus',
    modeAuto: 'Automatisch (lokal)',
    modeOff: 'Aus (nur Auszug)',
    deviceReady: 'System-KI auf diesem Gerät erkannt.',
    privacyNote: 'Artikeltexte verlassen dein Gerät niemals. Ohne zusätzliches KI-Modell nutzt OpenNews eine schnelle Kurzfassung direkt aus dem Text.',
  },
  en: {
    title: 'Local AI (on-device only)',
    subtitle: 'Summaries run with no cloud, no account, and no API keys.',
    modeLabel: 'AI mode',
    modeAuto: 'Automatic (on-device)',
    modeOff: 'Off (extractive only)',
    deviceReady: 'System AI detected on this device.',
    privacyNote: 'Article text never leaves your device. Without an extra AI model, OpenNews creates a fast summary straight from the article.',
  },
  fr: {
    title: 'IA locale (sur l’appareil uniquement)',
    subtitle: 'Les résumés fonctionnent sans cloud, sans compte et sans clé API.',
    modeLabel: 'Mode IA',
    modeAuto: 'Automatique (local)',
    modeOff: 'Désactivé (extrait seul)',
    deviceReady: 'IA système détectée sur cet appareil.',
    privacyNote: 'Le texte des articles ne quitte jamais votre appareil. Sans modèle supplémentaire, OpenNews crée un résumé rapide à partir du texte.',
  },
  es: {
    title: 'IA local (solo en el dispositivo)',
    subtitle: 'Los resúmenes funcionan sin nube, sin cuenta y sin claves API.',
    modeLabel: 'Modo IA',
    modeAuto: 'Automática (local)',
    modeOff: 'Desactivada (solo extracto)',
    deviceReady: 'IA del sistema detectada en este dispositivo.',
    privacyNote: 'El texto de los artículos nunca sale de tu dispositivo. Sin modelo adicional, OpenNews crea un resumen rápido desde el texto.',
  },
  it: {
    title: 'IA locale (solo sul dispositivo)',
    subtitle: 'I riassunti funzionano senza cloud, senza account e senza chiavi API.',
    modeLabel: 'Modalità IA',
    modeAuto: 'Automatica (locale)',
    modeOff: 'Disattivata (solo estratto)',
    deviceReady: 'IA di sistema rilevata su questo dispositivo.',
    privacyNote: 'Il testo degli articoli non lascia mai il dispositivo. Senza modello aggiuntivo, OpenNews crea un riassunto rapido dal testo.',
  },
  pt: {
    title: 'IA local (apenas no dispositivo)',
    subtitle: 'Os resumos correm sem nuvem, sem conta e sem chaves API.',
    modeLabel: 'Modo IA',
    modeAuto: 'Automática (local)',
    modeOff: 'Desativada (apenas extrato)',
    deviceReady: 'IA do sistema detetada neste dispositivo.',
    privacyNote: 'O texto dos artigos nunca sai do dispositivo. Sem modelo adicional, o OpenNews cria um resumo rápido a partir do texto.',
  },
};

const MODEL_COPY: Record<AppLanguage, {
  heading: string;
  subtitle: string;
  wifiOnly: string;
  recommended: string;
  installed: string;
  activeExtractive: string;
  freeSpace: (free: string) => string;
  notEnoughStorage: string;
  download: string;
  resume: string;
  pause: string;
  cancel: string;
  remove: string;
  verifying: string;
  androidNote: string;
  webNote: string;
  errorWifi: string;
  errorStorage: string;
  errorFailed: string;
}> = {
  de: {
    heading: 'KI-Modelle auf dem Gerät',
    subtitle: 'Optionale Sprachmodelle direkt auf deinem Smartphone. Für schnelle Kurzfassungen ist kein Download nötig.',
    wifiOnly: 'Nur im WLAN laden',
    recommended: 'Empfohlen',
    installed: 'Installiert',
    activeExtractive: 'Kein Modell geladen · Schnell-Zusammenfassung aktiv',
    freeSpace: free => `Freier Speicher: ${free}`,
    notEnoughStorage: 'Zu wenig freier Speicherplatz (512 MB Reserve nötig).',
    download: 'Herunterladen',
    resume: 'Fortsetzen',
    pause: 'Pause',
    cancel: 'Abbrechen',
    remove: 'Löschen',
    verifying: 'Prüfe Datei…',
    androidNote: 'Modelle bleiben direkt auf deinem Gerät und werden im Hintergrund automatisch freigegeben.',
    webNote: 'Im Browser nutzt OpenNews automatische Kurzfassungen direkt auf deinem Gerät.',
    errorWifi: 'Bitte WLAN aktivieren oder „Nur im WLAN laden“ ausschalten.',
    errorStorage: 'Nicht genug freier Speicherplatz vorhanden.',
    errorFailed: 'Modell-Download fehlgeschlagen. Du kannst später fortsetzen.',
  },
  en: {
    heading: 'On-device AI models',
    subtitle: 'Optional language models stored on your device. No download is needed for fast summaries.',
    wifiOnly: 'Wi-Fi only',
    recommended: 'Recommended',
    installed: 'Installed',
    activeExtractive: 'No model loaded · quick summary active',
    freeSpace: free => `Free storage: ${free}`,
    notEnoughStorage: 'Not enough free storage (512 MB safety margin required).',
    download: 'Download',
    resume: 'Resume',
    pause: 'Pause',
    cancel: 'Cancel',
    remove: 'Delete',
    verifying: 'Checking file…',
    androidNote: 'Models stay right on your device and are automatically freed in the background.',
    webNote: 'In the browser, OpenNews uses fast on-device summaries automatically.',
    errorWifi: 'Connect to Wi-Fi or turn off “Wi-Fi only”.',
    errorStorage: 'Not enough free storage available.',
    errorFailed: 'Model download failed. You can resume later.',
  },
  fr: {
    heading: 'Modèles IA sur l’appareil',
    subtitle: 'Modèles optionnels stockés sur votre appareil. Aucun téléchargement requis pour les résumés rapides.',
    wifiOnly: 'Wi-Fi uniquement',
    recommended: 'Recommandé',
    installed: 'Installé',
    activeExtractive: 'Aucun modèle chargé · résumé rapide actif',
    freeSpace: free => `Espace libre : ${free}`,
    notEnoughStorage: 'Espace libre insuffisant (marge de 512 Mo requise).',
    download: 'Télécharger',
    resume: 'Reprendre',
    pause: 'Pause',
    cancel: 'Annuler',
    remove: 'Supprimer',
    verifying: 'Vérification du fichier…',
    androidNote: 'Les modèles restent sur votre appareil et sont libérés automatiquement en arrière-plan.',
    webNote: 'Dans le navigateur, OpenNews crée des résumés rapides sur votre appareil.',
    errorWifi: 'Activez le Wi-Fi ou désactivez « Wi-Fi uniquement ».',
    errorStorage: 'Espace de stockage insuffisant.',
    errorFailed: 'Échec du téléchargement.',
  },
  es: {
    heading: 'Modelos de IA en el dispositivo',
    subtitle: 'Modelos opcionales guardados en tu dispositivo. No hace falta descargar nada para resúmenes rápidos.',
    wifiOnly: 'Solo Wi-Fi',
    recommended: 'Recomendado',
    installed: 'Instalado',
    activeExtractive: 'Sin modelo · resumen rápido activo',
    freeSpace: free => `Espacio libre: ${free}`,
    notEnoughStorage: 'Espacio insuficiente (se requieren 512 MB de margen).',
    download: 'Descargar',
    resume: 'Reanudar',
    pause: 'Pausar',
    cancel: 'Cancelar',
    remove: 'Eliminar',
    verifying: 'Comprobando archivo…',
    androidNote: 'Los modelos permanecen en tu dispositivo y se liberan automáticamente en segundo plano.',
    webNote: 'En el navegador, OpenNews genera resúmenes rápidos en tu dispositivo.',
    errorWifi: 'Conecta el Wi-Fi o desactiva «Solo Wi-Fi».',
    errorStorage: 'No hay suficiente espacio libre.',
    errorFailed: 'Error al descargar el modelo.',
  },
  it: {
    heading: 'Modelli IA sul dispositivo',
    subtitle: 'Modelli opzionali salvati sul dispositivo. Non serve scaricare nulla per riassunti rapidi.',
    wifiOnly: 'Solo Wi-Fi',
    recommended: 'Consigliato',
    installed: 'Installato',
    activeExtractive: 'Nessun modello · riassunto rapido attivo',
    freeSpace: free => `Spazio libero: ${free}`,
    notEnoughStorage: 'Spazio insufficiente (margine di 512 MB richiesto).',
    download: 'Scarica',
    resume: 'Riprendi',
    pause: 'Pausa',
    cancel: 'Annulla',
    remove: 'Elimina',
    verifying: 'Verifica del file…',
    androidNote: 'I modelli restano sul dispositivo e vengono liberati automaticamente in background.',
    webNote: 'Nel browser, OpenNews crea riassunti rapidi sul dispositivo.',
    errorWifi: 'Attiva il Wi-Fi o disattiva «Solo Wi-Fi».',
    errorStorage: 'Spazio di archiviazione insufficiente.',
    errorFailed: 'Download del modello non riuscito.',
  },
  pt: {
    heading: 'Modelos de IA no dispositivo',
    subtitle: 'Modelos opcionais guardados no dispositivo. Não precisa descarregar nada para resumos rápidos.',
    wifiOnly: 'Apenas Wi-Fi',
    recommended: 'Recomendado',
    installed: 'Instalado',
    activeExtractive: 'Sem modelo · resumo rápido ativo',
    freeSpace: free => `Espaço livre: ${free}`,
    notEnoughStorage: 'Espaço insuficiente (margem de 512 MB necessária).',
    download: 'Transferir',
    resume: 'Retomar',
    pause: 'Pausar',
    cancel: 'Cancelar',
    remove: 'Eliminar',
    verifying: 'A verificar ficheiro…',
    androidNote: 'Os modelos ficam no dispositivo e são libertados automaticamente em segundo plano.',
    webNote: 'No navegador, o OpenNews gera resumos rápidos no dispositivo.',
    errorWifi: 'Ligue o Wi-Fi ou desative «Apenas Wi-Fi».',
    errorStorage: 'Espaço livre insuficiente.',
    errorFailed: 'Falha ao transferir o modelo.',
  },
};

export const SettingsAISection: React.FC<SettingsAISectionProps> = ({
  aiConfig,
  onUpdateAIConfig,
  onResetAlgorithm,
}) => {
  const { t, lang } = useI18n();
  const copy = SECTION_COPY[lang] ?? SECTION_COPY.de;
  const modelCopy = MODEL_COPY[lang] ?? MODEL_COPY.de;
  const [deviceAvailable, setDeviceAvailable] = useState(false);
  const [caps, setCaps] = useState<LiteRtDeviceCapabilities | null>(null);
  const [wifiOnly, setWifiOnly] = useState(true);
  const [activeDownload, setActiveDownload] = useState<LiteRtDownloadProgress | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);

  const refreshCaps = useCallback(async () => {
    const next = await getLiteRtCapabilities();
    setCaps(next);
  }, []);

  useEffect(() => {
    let active = true;
    void localAIAvailable(lang).then(value => { if (active) setDeviceAvailable(value); });
    void getLiteRtCapabilities().then(next => { if (active) setCaps(next); });
    return () => { active = false; };
  }, [lang]);

  const handleDownload = async (modelId: LiteRtModelId) => {
    setModelError(null);
    setActiveDownload({ modelId, bytes: 0, totalBytes: 1, progress: 0, state: 'downloading' });
    try {
      await downloadLiteRtModel(modelId, {
        wifiOnly,
        onProgress: ev => setActiveDownload(ev),
      });
      triggerHaptic('success');
      await refreshCaps();
    } catch (err) {
      triggerHaptic('warning');
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('ai_wifi_required')) setModelError(modelCopy.errorWifi);
      else if (msg.includes('ai_insufficient_storage')) setModelError(modelCopy.errorStorage);
      else setModelError(modelCopy.errorFailed);
    } finally {
      setActiveDownload(null);
    }
  };

  const handlePause = async () => {
    triggerHaptic('selection');
    await pauseLiteRtDownload();
    await refreshCaps();
  };

  const handleCancel = async (modelId: LiteRtModelId) => {
    triggerHaptic('selection');
    await cancelLiteRtDownload(modelId);
    setActiveDownload(null);
    await refreshCaps();
  };

  const handleDelete = async (modelId: LiteRtModelId) => {
    triggerHaptic('impact');
    await deleteLiteRtModel(modelId);
    await refreshCaps();
  };

  const anyInstalled = Boolean(caps?.models.some(m => m.installed));

  return (
    <>
      <section className="settings-group space-y-3 p-5" aria-labelledby="personalization-heading">
        <h2 id="personalization-heading" className="text-base font-bold text-[var(--ink)]">{t('aiLocalRecTitle')}</h2>
        <p className="text-sm leading-relaxed text-[var(--muted)]">{t('aiLocalRecDesc')}</p>
        <button type="button" className="choice-pill min-h-[44px]" onClick={onResetAlgorithm}>
          {t('aiResetAlgorithm')}
        </button>
      </section>

      <div className="liquid-glass rounded-[26px] p-5 space-y-5" data-testid="settings-local-ai-card">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-500">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">{copy.title}</h2>
            <p className="text-xs text-[var(--muted)]">{copy.subtitle}</p>
          </div>
        </div>

        <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[var(--ink)]">
          <span>{copy.modeLabel}</span>
          <select
            data-testid="ai-mode-select"
            className="preference-input min-h-[44px] w-full sm:w-56"
            value={aiConfig.mode === 'off' ? 'off' : 'auto-private'}
            onChange={event => onUpdateAIConfig({ ...aiConfig, mode: event.target.value as AIMode })}
          >
            <option value="auto-private">{copy.modeAuto}</option>
            <option value="off">{copy.modeOff}</option>
          </select>
        </label>

        <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[var(--ink)]">
          <span>{t('aiDefaultStyleLabel')}</span>
          <select
            className="preference-input min-h-[44px] w-full sm:w-56"
            value={resolveSummaryStyle(aiConfig.summaryStyle)}
            onChange={event => onUpdateAIConfig({ ...aiConfig, summaryStyle: resolveSummaryStyle(event.target.value) })}
          >
            {Object.keys(SUMMARY_STYLES).map(id => (
              <option key={id} value={id}>{getSummaryStyleLabel(resolveSummaryStyle(id), lang)}</option>
            ))}
          </select>
        </label>

        <p className="text-xs text-[var(--muted)]" role="status">
          {deviceAvailable ? copy.deviceReady : anyInstalled ? modelCopy.installed : modelCopy.activeExtractive}
        </p>

        <div className="flex min-h-[44px] items-center justify-between gap-4 border-t border-[var(--line)] pt-3">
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

        <p className="text-xs leading-relaxed text-[var(--muted)] border-t border-[var(--line)] pt-3">
          {copy.privacyNote}
        </p>
      </div>

      {caps && (
        <section
          className="liquid-glass rounded-[26px] p-5 space-y-4"
          data-testid="settings-litert-models-card"
          aria-labelledby="litert-models-heading"
        >
          <div className="space-y-1">
            <h2 id="litert-models-heading" className="text-base font-bold text-[var(--ink)]">
              {modelCopy.heading}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--muted)]">{modelCopy.subtitle}</p>
          </div>

          {caps.platform === 'android' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
                <span className="text-xs text-[var(--muted)]">
                  {modelCopy.freeSpace(formatModelBytes(caps.freeStorageBytes))}
                </span>
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--ink)]">
                  <Wifi className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{modelCopy.wifiOnly}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    data-testid="litert-wifi-only-toggle"
                    checked={wifiOnly}
                    onChange={e => setWifiOnly(e.target.checked)}
                  />
                </label>
              </div>

              {modelError && (
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400">
                  {modelError}
                </p>
              )}

              <div className="space-y-3">
                {caps.models.map(model => {
                  const isDownloading = activeDownload?.modelId === model.id;
                  const remainingBytes = Math.max(0, model.expectedBytes - model.partialBytes);
                  const storageOk = hasEnoughStorage(caps.freeStorageBytes, remainingBytes);
                  const partialPct = model.expectedBytes > 0
                    ? Math.round((model.partialBytes * 100) / model.expectedBytes)
                    : 0;
                  const displayName = model.id === 'gemma-4-e4b-it' ? 'Gemma 4 E4B IT' : 'Gemma 4 E2B IT';

                  return (
                    <div
                      key={model.id}
                      data-testid={`litert-model-${model.id}`}
                      className="rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] p-4 space-y-3"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[var(--ink)]">{displayName}</span>
                            {model.recommended && (
                              <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                                {modelCopy.recommended}
                              </span>
                            )}
                            {model.installed && (
                              <span className="motion-success-pop rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                                {modelCopy.installed}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            {formatModelBytes(model.expectedBytes)} · {model.license}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {model.installed ? (
                            <button
                              type="button"
                              className="choice-pill min-h-[44px] inline-flex items-center gap-1.5 text-xs"
                              onClick={() => void handleDelete(model.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {modelCopy.remove}
                            </button>
                          ) : isDownloading ? (
                            <>
                              <button
                                type="button"
                                className="choice-pill min-h-[44px] inline-flex items-center gap-1.5 text-xs"
                                onClick={() => void handlePause()}
                              >
                                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                {modelCopy.pause}
                              </button>
                              <button
                                type="button"
                                className="choice-pill min-h-[44px] inline-flex items-center gap-1.5 text-xs"
                                onClick={() => void handleCancel(model.id)}
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                {modelCopy.cancel}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={!model.eligible || !storageOk}
                              className="primary-action min-h-[44px] inline-flex items-center gap-1.5 px-3.5 text-xs disabled:opacity-50"
                              onClick={() => void handleDownload(model.id)}
                            >
                              {model.partialBytes > 0 ? (
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {model.partialBytes > 0 ? `${modelCopy.resume} (${partialPct} %)` : modelCopy.download}
                            </button>
                          )}
                        </div>
                      </div>

                      {!storageOk && !model.installed && (
                        <p className="text-xs text-rose-700 dark:text-rose-400">{modelCopy.notEnoughStorage}</p>
                      )}

                      {isDownloading && activeDownload && (
                        <div className="space-y-1.5">
                          <div
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={activeDownload.progress}
                            aria-label={`${displayName} ${activeDownload.progress}%`}
                            className="h-2 w-full overflow-hidden rounded-full bg-[var(--control)]"
                          >
                            <div
                              className="download-progress-fill h-full bg-[var(--accent)]"
                              style={{ transform: `scaleX(${Math.max(0.02, activeDownload.progress / 100)})` }}
                            />
                          </div>
                          <p className="text-[11px] text-[var(--muted)]">
                            {activeDownload.state === 'verifying'
                              ? modelCopy.verifying
                              : `${activeDownload.progress} % · ${formatModelBytes(activeDownload.bytes)} / ${formatModelBytes(activeDownload.totalBytes)}`}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-xs leading-relaxed text-[var(--muted)]">{modelCopy.androidNote}</p>
            </>
          ) : (
            <p className="rounded-xl bg-[var(--panel-2)] px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-soft)]">
              {modelCopy.webNote}
            </p>
          )}
        </section>
      )}
    </>
  );
};
