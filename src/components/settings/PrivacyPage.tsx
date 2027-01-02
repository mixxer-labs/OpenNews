import { Capacitor } from '@capacitor/core';
import { lazy, Suspense, type ReactNode } from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { SettingsCopy } from '../../lib/i18n/settingsCopy';
import { DEFAULT_PREFERENCES, DEFAULT_RANKING_WEIGHTS, TOPICS, type AppPreferences, type CalmModePreferences, type RankingWeights } from '../../lib/storage/preferences';
import { DEFAULT_STRESS_KEYWORDS, parseStressKeywordInput } from '../../lib/search/calmMode';
import type { AppLanguage, NewsCategory, ReaderFontFamily, ThemeMode } from '../../types/news';
import { TransparencyLogSection } from './TransparencyLogSection';

const TransparencyCenter = lazy(() =>
  import('./TransparencyCenter').then(m => ({ default: m.TransparencyCenter })),
);

const CALM_MODE_COPY: Record<AppLanguage, { heading: string; desc: string; toggle: string; keywords: string; keywordsHint: string; topics: string; reset: string }> = {
  de: {
    heading: 'Ruhemodus',
    desc: 'Dämpft belastende Begriffe und Themen nach deiner eigenen Liste. Wichtige Eilmeldungen ab 3 Verlagen bleiben als reine Textzeile sichtbar.',
    toggle: 'Ruhemodus aktivieren',
    keywords: 'Dämpfende Begriffe',
    keywordsHint: 'Kommagetrennt; es werden keine Artikel gelöscht und keine KI-Stimmungen geschätzt.',
    topics: 'Themen dämpfen',
    reset: 'Standardliste wiederherstellen',
  },
  en: {
    heading: 'Calm mode',
    desc: 'Dampens stressful keywords and topics using your visible list. Major breaking stories from 3+ publishers stay as plain text lines.',
    toggle: 'Enable calm mode',
    keywords: 'Dampening keywords',
    keywordsHint: 'Comma-separated; nothing is deleted and no AI sentiment guessing is used.',
    topics: 'Dampen topics',
    reset: 'Restore default list',
  },
  fr: {
    heading: 'Mode calme',
    desc: 'Atténue les mots-clés et thèmes stressants selon votre liste visible. Les alertes majeures (3+ médias) restent en texte simple.',
    toggle: 'Activer le mode calme',
    keywords: 'Mots-clés atténués',
    keywordsHint: 'Séparés par des virgules ; aucun article supprimé ni analyse IA.',
    topics: 'Atténuer des thèmes',
    reset: 'Rétablir la liste par défaut',
  },
  es: {
    heading: 'Modo calma',
    desc: 'Atenúa palabras clave y temas estresantes según tu lista visible. Las alertas graves (3+ medios) siguen como texto simple.',
    toggle: 'Activar modo calma',
    keywords: 'Palabras clave atenuadas',
    keywordsHint: 'Separadas por comas; no se borra nada ni se usa IA.',
    topics: 'Atenuar temas',
    reset: 'Restaurar lista predeterminada',
  },
  it: {
    heading: 'Modalità calma',
    desc: 'Attenua parole chiave e temi stressanti secondo la tua lista visibile. Le notizie critiche (3+ editori) restano come riga di testo.',
    toggle: 'Attiva modalità calma',
    keywords: 'Parole chiave attenuate',
    keywordsHint: 'Separate da virgole; nessun articolo eliminato né stime IA.',
    topics: 'Attenua temi',
    reset: 'Ripristina elenco predefinito',
  },
  pt: {
    heading: 'Modo calmo',
    desc: 'Atenua palavras-chave e temas estressantes pela sua lista visível. Alertas graves (3+ veículos) ficam como linha de texto.',
    toggle: 'Ativar modo calmo',
    keywords: 'Palavras-chave atenuadas',
    keywordsHint: 'Separadas por vírgula; nada é excluído nem avaliado por IA.',
    topics: 'Atenuar temas',
    reset: 'Restaurar lista padrão',
  },
};

const RANKING_COPY: Record<AppLanguage, { heading: string; recency: string; diversity: string; interests: string }> = {
  de: { heading: 'Feed-Reihenfolge anpassen', recency: 'Aktualität', diversity: 'Vielfalt', interests: 'Interessen' },
  en: { heading: 'Feed order', recency: 'Recency', diversity: 'Diversity', interests: 'Interests' },
  fr: { heading: 'Ordre du fil', recency: 'Actualité', diversity: 'Diversité', interests: 'Intérêts' },
  es: { heading: 'Orden de noticias', recency: 'Actualidad', diversity: 'Diversidad', interests: 'Intereses' },
  it: { heading: 'Ordine delle notizie', recency: 'Attualità', diversity: 'Diversità', interests: 'Interessi' },
  pt: { heading: 'Ordem das notícias', recency: 'Atualidade', diversity: 'Diversidade', interests: 'Interesses' },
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
  const { t, lang, categoryLabel } = useI18n();
  const rankingCopy = RANKING_COPY[lang] ?? RANKING_COPY.de;
  const calmCopy = CALM_MODE_COPY[lang] ?? CALM_MODE_COPY.de;
  const calmMode: CalmModePreferences = preferences.calmMode ?? {
    enabled: false,
    stressKeywords: [...DEFAULT_STRESS_KEYWORDS],
    dampenedTopics: [],
  };
  const updateCalmMode = (patch: Partial<CalmModePreferences>) => {
    onPreferences({ ...preferences, calmMode: { ...calmMode, ...patch } });
  };
  const toggleDampenedTopic = (topic: NewsCategory) => {
    const exists = calmMode.dampenedTopics.includes(topic);
    updateCalmMode({
      dampenedTopics: exists
        ? calmMode.dampenedTopics.filter(item => item !== topic)
        : [...calmMode.dampenedTopics, topic],
    });
  };

  return (
    <div className="space-y-4">
      <div className="settings-group p-5 space-y-3 leading-relaxed">
        <p>{t('settingsPrivacyNote1')}</p>
        <p>{t('settingsPrivacyNote2')}</p>
        <p>
          {t('settingsPrivacyContact')}{' '}
          {supportEmail ? (
            <a className="break-words underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>
          ) : (
            <a className="break-words underline" href={`${sourceUrl}/issues`} target="_blank" rel="noopener noreferrer">{`${sourceUrl.replace(/^https?:\/\//, '')}/issues`}</a>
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
      <Suspense fallback={null}>
        <TransparencyCenter
          onFullReset={() => {
            onResetAlgorithm?.();
            onPreferences({ ...DEFAULT_PREFERENCES, language: preferences.language });
          }}
        />
      </Suspense>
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
        <div className="space-y-3 border-t border-[var(--line)] pt-4" data-testid="calm-mode-section">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[var(--ink)]">{calmCopy.heading}</h3>
              <p className="text-xs leading-relaxed text-[var(--muted)]">{calmCopy.desc}</p>
            </div>
            <button
              type="button"
              role="switch"
              data-testid="calm-mode-toggle"
              aria-checked={calmMode.enabled}
              aria-label={calmCopy.toggle}
              onClick={() => updateCalmMode({ enabled: !calmMode.enabled })}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                calmMode.enabled ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  calmMode.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          {calmMode.enabled && (
            <div className="space-y-3 pt-1">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--ink)]">{calmCopy.keywords}</span>
                <textarea
                  rows={2}
                  data-testid="calm-mode-keywords"
                  className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] p-2 text-xs text-[var(--ink)]"
                  value={calmMode.stressKeywords.join(', ')}
                  onChange={e => updateCalmMode({ stressKeywords: parseStressKeywordInput(e.target.value) })}
                />
                <span className="block text-[11px] text-[var(--muted)]">{calmCopy.keywordsHint}</span>
              </label>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">{calmCopy.topics}</span>
                <div className="flex flex-wrap gap-1.5">
                  {TOPICS.map(topic => {
                    const active = calmMode.dampenedTopics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        data-testid={`calm-mode-topic-${topic}`}
                        aria-pressed={active}
                        onClick={() => toggleDampenedTopic(topic)}
                        className={`choice-pill text-xs ${active ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : ''}`}
                      >
                        {categoryLabel(topic)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                className="choice-pill text-xs"
                onClick={() => updateCalmMode({ stressKeywords: [...DEFAULT_STRESS_KEYWORDS] })}
              >
                {calmCopy.reset}
              </button>
            </div>
          )}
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
