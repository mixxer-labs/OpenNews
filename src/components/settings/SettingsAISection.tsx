import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import type { AIMode, AIProviderConfig, AppLanguage } from '../../types/news';
import { useI18n } from '../../lib/i18n/i18n';
import { localAIAvailable } from '../../lib/ai/localAI';
import { resolveSummaryStyle, SUMMARY_STYLES } from '../../lib/ai/summaryStyles';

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
    privacyNote: 'Artikeltexte verlassen dein Gerät für Zusammenfassungen niemals. Gibt es kein lokales KI-Modell, nutzt OpenNews eine schnelle extraktive Zusammenfassung.',
  },
  en: {
    title: 'Local AI (on-device only)',
    subtitle: 'Summaries run with no cloud, no account, and no API keys.',
    modeLabel: 'AI mode',
    modeAuto: 'Automatic (on-device)',
    modeOff: 'Off (extractive only)',
    deviceReady: 'System AI detected on this device.',
    privacyNote: 'Article text never leaves your device for summaries. When no local AI model is available, OpenNews uses a fast extractive summary.',
  },
  fr: {
    title: 'IA locale (sur l’appareil uniquement)',
    subtitle: 'Les résumés fonctionnent sans cloud, sans compte et sans clé API.',
    modeLabel: 'Mode IA',
    modeAuto: 'Automatique (local)',
    modeOff: 'Désactivé (extrait seul)',
    deviceReady: 'IA système détectée sur cet appareil.',
    privacyNote: 'Le texte des articles ne quitte jamais votre appareil. Sans modèle local, OpenNews utilise un résumé extractif rapide.',
  },
  es: {
    title: 'IA local (solo en el dispositivo)',
    subtitle: 'Los resúmenes funcionan sin nube, sin cuenta y sin claves API.',
    modeLabel: 'Modo IA',
    modeAuto: 'Automática (local)',
    modeOff: 'Desactivada (solo extracto)',
    deviceReady: 'IA del sistema detectada en este dispositivo.',
    privacyNote: 'El texto de los artículos nunca sale de tu dispositivo. Sin modelo local, OpenNews usa un resumen extractivo rápido.',
  },
  it: {
    title: 'IA locale (solo sul dispositivo)',
    subtitle: 'I riassunti funzionano senza cloud, senza account e senza chiavi API.',
    modeLabel: 'Modalità IA',
    modeAuto: 'Automatica (locale)',
    modeOff: 'Disattivata (solo estratto)',
    deviceReady: 'IA di sistema rilevata su questo dispositivo.',
    privacyNote: 'Il testo degli articoli non lascia mai il dispositivo. Senza modello locale, OpenNews usa un riassunto estrattivo rapido.',
  },
  pt: {
    title: 'IA local (apenas no dispositivo)',
    subtitle: 'Os resumos correm sem nuvem, sem conta e sem chaves API.',
    modeLabel: 'Modo IA',
    modeAuto: 'Automática (local)',
    modeOff: 'Desativada (apenas extrato)',
    deviceReady: 'IA do sistema detetada neste dispositivo.',
    privacyNote: 'O texto dos artigos nunca sai do dispositivo. Sem modelo local, o OpenNews usa um resumo extrativo rápido.',
  },
};

export const SettingsAISection: React.FC<SettingsAISectionProps> = ({
  aiConfig,
  onUpdateAIConfig,
  onResetAlgorithm,
}) => {
  const { t, lang } = useI18n();
  const copy = SECTION_COPY[lang] ?? SECTION_COPY.de;
  const [deviceAvailable, setDeviceAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    void localAIAvailable(lang).then(value => { if (active) setDeviceAvailable(value); });
    return () => { active = false; };
  }, [lang]);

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
            className="preference-input min-h-[44px]"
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
            className="preference-input min-h-[44px]"
            value={resolveSummaryStyle(aiConfig.summaryStyle)}
            onChange={event => onUpdateAIConfig({ ...aiConfig, summaryStyle: resolveSummaryStyle(event.target.value) })}
          >
            {Object.entries(SUMMARY_STYLES).map(([id, preset]) => (
              <option key={id} value={id}>{preset.label}</option>
            ))}
          </select>
        </label>

        <p className="text-xs text-[var(--muted)]" role="status">
          {deviceAvailable ? copy.deviceReady : t('aiDeviceUnavailable')}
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
    </>
  );
};
