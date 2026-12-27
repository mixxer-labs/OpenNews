import { Capacitor } from '@capacitor/core';
import type { ReactNode } from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { SettingsCopy } from '../../lib/i18n/settingsCopy';
import { DEFAULT_PREFERENCES, DEFAULT_RANKING_WEIGHTS, type AppPreferences, type RankingWeights } from '../../lib/storage/preferences';
import type { AppLanguage, ReaderFontFamily, ThemeMode } from '../../types/news';
import { TransparencyLogSection } from './TransparencyLogSection';

const RANKING_COPY: Record<AppLanguage, { heading: string; recency: string; diversity: string; interests: string }> = {
  de: { heading: 'Algorithmus zum Anfassen', recency: 'Aktualität', diversity: 'Vielfalt', interests: 'Interessen' },
  en: { heading: 'Feed ranking controls', recency: 'Recency', diversity: 'Diversity', interests: 'Interests' },
  fr: { heading: 'Réglage de l’algorithme', recency: 'Actualité', diversity: 'Diversité', interests: 'Intérêts' },
  es: { heading: 'Ajuste del algoritmo', recency: 'Actualidad', diversity: 'Diversidad', interests: 'Intereses' },
  it: { heading: 'Controllo dell’algoritmo', recency: 'Attualità', diversity: 'Diversità', interests: 'Interessi' },
  pt: { heading: 'Controle do algoritmo', recency: 'Atualidade', diversity: 'Diversidade', interests: 'Interesses' },
};

export function PrivacyPage({
  supportEmail,
  sourceUrl,
  privacyUrl,
  imprintUrl,
  allowDirectFetch,
  onAllowDirectFetch,
  backupControls,
  onResetAlgorithm,
  preferences,
  onPreferences,
  onTheme,
  onFontFamily,
  onNewspaperMode,
  recommendedStatus,
  onSetRecommendedStatus,
  copy,
}: {
  supportEmail: string;
  sourceUrl: string;
  privacyUrl: string;
  imprintUrl: string;
  allowDirectFetch: boolean;
  onAllowDirectFetch?: (enabled: boolean) => void;
  backupControls: ReactNode;
  onResetAlgorithm?: () => void;
  preferences: AppPreferences;
  onPreferences: (next: AppPreferences) => void;
  onTheme: (theme: ThemeMode) => void;
  onFontFamily: (value: ReaderFontFamily) => void;
  onNewspaperMode?: (value: boolean) => void;
  recommendedStatus: string;
  onSetRecommendedStatus: (status: string) => void;
  copy: SettingsCopy;
}) {
  const { t, lang } = useI18n();
  const rankingCopy = RANKING_COPY[lang] ?? RANKING_COPY.de;

  return (
    <div className="space-y-4">
      <div className="settings-group p-5 space-y-3 leading-relaxed">
        <p>{t('settingsPrivacyNote1')}</p>
        <p>{t('settingsPrivacyNote2')}</p>
        <p>
          {t('settingsPrivacyContact')}{' '}
          {supportEmail ? (
            <a className="break-all underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>
          ) : (
            <a className="break-all underline" href={`${sourceUrl}/issues`} target="_blank" rel="noopener noreferrer">{`${sourceUrl}/issues`}</a>
          )}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a className="underline" href={privacyUrl} target="_blank" rel="noopener noreferrer">{t('settingsPrivacyPolicy')}</a>
          <a className="underline" href={imprintUrl} target="_blank" rel="noopener noreferrer">{t('settingsImprint')}</a>
        </p>
      </div>
      {!Capacitor.isNativePlatform() && onAllowDirectFetch && (
        <div className="settings-group p-5 space-y-2">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--ink)]">{t('privacyDirectFetchLabel')}</p>
              <p className="text-xs leading-relaxed text-[var(--muted)]">{t('privacyDirectFetchHelp')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowDirectFetch}
              aria-label={t('privacyDirectFetchLabel')}
              onClick={() => onAllowDirectFetch(!allowDirectFetch)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                allowDirectFetch ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  allowDirectFetch ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      )}
      <TransparencyLogSection />
      <div className="settings-group p-5 space-y-4">
        <div className="space-y-3" data-testid="ranking-weights-section">
          <h3 className="text-sm font-bold text-[var(--ink)]">
            {rankingCopy.heading}
          </h3>
          {([
            ['recency', rankingCopy.recency],
            ['diversity', rankingCopy.diversity],
            ['interests', rankingCopy.interests],
          ] as const).map(([key, label]) => {
            const weights: RankingWeights = preferences.rankingWeights ?? DEFAULT_RANKING_WEIGHTS;
            const value = weights[key];
            return (
              <label key={key} className="block space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                  <span>{label}</span>
                  <span className="tabular-nums text-[var(--muted)]">{value}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={value}
                  data-testid={`ranking-slider-${key}`}
                  onChange={e => onPreferences({
                    ...preferences,
                    rankingWeights: { ...weights, [key]: Number(e.target.value) },
                  })}
                  className="w-full accent-[var(--accent)]"
                />
              </label>
            );
          })}
        </div>
        <div className="border-t border-[var(--line)] pt-3">
          {backupControls}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
          {onResetAlgorithm && (
            <button type="button" className="choice-pill min-h-[44px]" onClick={onResetAlgorithm}>
              {t('aiResetAlgorithm')}
            </button>
          )}
          <button
            type="button"
            className="choice-pill min-h-[44px]"
            onClick={() => {
              onPreferences({ ...DEFAULT_PREFERENCES, language: preferences.language, topics: preferences.topics });
              onTheme('system');
              onFontFamily('sans');
              onNewspaperMode?.(false);
              onSetRecommendedStatus(copy.recommendedApplied);
            }}
          >
            {t('settingsApplyRecommended')}
          </button>
        </div>
        {recommendedStatus && (
          <p role="status" className="text-xs font-medium text-[var(--accent)]">
            {recommendedStatus}
          </p>
        )}
      </div>
    </div>
  );
}
