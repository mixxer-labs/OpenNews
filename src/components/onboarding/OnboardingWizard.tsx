import {
  ArrowRight,
  Check,
  FileText,
  Globe,
  Headphones,
  Layers,
  Palette,
  Plus,
  Radio,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_AI_MODE, DEFAULT_EDITION_SIZE, EDITION_SIZES } from '../../config/defaults';
import { RADIO_STATIONS } from '../../lib/audio/radioCatalog';
import { STARTER_PACKS, type StarterPack } from '../../lib/feeds/catalog';
import { APP_LANGUAGES, resolveLanguage, useI18n } from '../../lib/i18n/i18n';
import {
  buildOnboardingRecommendations,
  detectUserRegionAndLanguages,
  formatRegionBadge,
  getFormatLabel,
  getRegionDefaultLanguage,
  getRegionName,
  resolveContentLanguages,
  resolvePreferredFormats,
  USER_REGIONS,
  type ContentFormat,
  type UserRegion,
} from '../../lib/i18n/regionFormat';
import type { EditionSize } from '../../lib/storage/preferences';
import type { AIMode, AppLanguage, NewsSource } from '../../types/news';
import { ThemeChoices, TopicChoices, type AppearanceProps } from '../settings/PreferenceControls';

const VOLUME_COPY: Record<AppLanguage, {
  heading: string;
  short: string;
  normal: string;
  detailed: string;
  stories: (count: number) => string;
  aiTitle: string;
  aiDesc: string;
  aiAuto: string;
  aiBest: string;
  aiOff: string;
  privacyBadge: string;
}> = {
  de: {
    heading: 'Wie viel möchtest du lesen?',
    short: 'Kurz',
    normal: 'Normal',
    detailed: 'Ausführlich',
    stories: n => `${n} Storys`,
    aiTitle: 'KI-Hilfe (Standard: Automatisch, lokal)',
    aiDesc: 'Auf Wunsch hilft KI direkt auf deinem Gerät beim Zusammenfassen – ohne Cloud, ohne Konto und ohne API-Schlüssel. Du kannst sie jederzeit einfach ausschalten.',
    aiAuto: 'Automatisch (lokal)',
    aiBest: 'Automatisch (lokal)',
    aiOff: 'Aus',
    privacyBadge: '100 % auf deinem Gerät',
  },
  en: {
    heading: 'How much do you want to read?',
    short: 'Short',
    normal: 'Normal',
    detailed: 'Detailed',
    stories: n => `${n} stories`,
    aiTitle: 'AI help (Default: Automatic, local)',
    aiDesc: 'AI can summarize articles directly on your device — no cloud, no account, and no API keys. You can turn it off anytime.',
    aiAuto: 'Automatic (local)',
    aiBest: 'Automatic (local)',
    aiOff: 'Off',
    privacyBadge: '100% on your device',
  },
  fr: {
    heading: 'Combien souhaitez-vous lire ?',
    short: 'Court',
    normal: 'Normal',
    detailed: 'Détaillé',
    stories: n => `${n} sujets`,
    aiTitle: 'Aide IA (par défaut : Automatique, locale)',
    aiDesc: 'L’IA peut résumer vos articles directement sur votre appareil — sans cloud, sans compte et sans clé API. Vous pouvez la désactiver à tout moment.',
    aiAuto: 'Automatique (locale)',
    aiBest: 'Automatique (locale)',
    aiOff: 'Désactivé',
    privacyBadge: '100 % sur votre appareil',
  },
  es: {
    heading: '¿Cuánto quieres leer?',
    short: 'Corto',
    normal: 'Normal',
    detailed: 'Detallado',
    stories: n => `${n} noticias`,
    aiTitle: 'Ayuda IA (por defecto: Automática, local)',
    aiDesc: 'La IA puede resumir artículos directamente en tu dispositivo: sin nube, sin cuenta y sin claves API. Puedes desactivarla cuando quieras.',
    aiAuto: 'Automática (local)',
    aiBest: 'Automática (local)',
    aiOff: 'Desactivada',
    privacyBadge: '100 % en tu dispositivo',
  },
  it: {
    heading: 'Quanto vuoi leggere?',
    short: 'Breve',
    normal: 'Normale',
    detailed: 'Approfondito',
    stories: n => `${n} notizie`,
    aiTitle: 'Aiuto IA (predefinito: Automatico, locale)',
    aiDesc: 'L’IA può riassumere gli articoli direttamente sul tuo dispositivo: senza cloud, senza account e senza chiavi API. Puoi disattivarla quando vuoi.',
    aiAuto: 'Automatico (locale)',
    aiBest: 'Automatico (locale)',
    aiOff: 'Disattivata',
    privacyBadge: '100 % sul dispositivo',
  },
  pt: {
    heading: 'Quanto queres ler?',
    short: 'Curto',
    normal: 'Normal',
    detailed: 'Detalhado',
    stories: n => `${n} histórias`,
    aiTitle: 'Ajuda IA (padrão: Automática, local)',
    aiDesc: 'A IA pode resumir artigos diretamente no teu dispositivo — sem nuvem, sem conta e sem chaves API. Podes desativá-la quando quiseres.',
    aiAuto: 'Automática (local)',
    aiBest: 'Automática (local)',
    aiOff: 'Desativada',
    privacyBadge: '100 % no teu dispositivo',
  },
};

const FORMAT_CARD_META: ReadonlyArray<{
  id: ContentFormat;
  icon: typeof FileText;
  descKey: 'onboardingFormatTextDesc' | 'onboardingFormatAudioDesc' | 'onboardingFormatVideoDesc' | 'onboardingFormatRadioDesc';
}> = [
  { id: 'text', icon: FileText, descKey: 'onboardingFormatTextDesc' },
  { id: 'audio', icon: Headphones, descKey: 'onboardingFormatAudioDesc' },
  { id: 'video', icon: Video, descKey: 'onboardingFormatVideoDesc' },
  { id: 'radio', icon: Radio, descKey: 'onboardingFormatRadioDesc' },
];

export function Onboarding({
  sources,
  onSetSourceSubscriptions,
  onApplyStarterPack,
  onCompleteTailored,
  onFinish,
  onConfigure,
  ...appearance
}: AppearanceProps & {
  sources: NewsSource[];
  onSetSourceSubscriptions: (ids: string[], subscribed: boolean) => void;
  onApplyStarterPack?: (pack: StarterPack, subscribe: boolean) => void;
  onCompleteTailored?: (opts: {
    region: UserRegion;
    contentLanguages: AppLanguage[];
    preferredFormats: ContentFormat[];
    sourceIds: string[];
    radioFavoriteIds: string[];
    enablePodcastsFormat: boolean;
  }) => void;
  onFinish: () => void;
  onConfigure: () => void;
}) {
  const { lang, t } = useI18n();
  const [step, setStep] = useState(0);
  const [showAllRegions, setShowAllRegions] = useState(false);
  const [manualSourcesTouched, setManualSourcesTouched] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step > 0) title.current?.focus(); }, [step]);
  const { preferences, onPreferences } = appearance;
  const StepIcon = [Globe, Layers, Palette][step];
  const volumeCopy = VOLUME_COPY[lang] ?? VOLUME_COPY.de;
  const selectedEditionSize: EditionSize = preferences.editionSize ?? DEFAULT_EDITION_SIZE;
  const selectedAIMode: AIMode = preferences.aiMode ?? DEFAULT_AI_MODE;

  const detected = useMemo(() => detectUserRegionAndLanguages(), []);
  const selectedRegion: UserRegion = preferences.region ?? detected.region;
  const selectedContentLanguages: AppLanguage[] = useMemo(
    () => resolveContentLanguages(
      preferences.contentLanguages,
      preferences.language && preferences.language !== 'system' ? resolveLanguage(preferences.language) : detected.primaryLanguage,
    ),
    [preferences.contentLanguages, preferences.language, detected.primaryLanguage],
  );
  const selectedFormats: ContentFormat[] = useMemo(
    () => resolvePreferredFormats(preferences.preferredFormats),
    [preferences.preferredFormats],
  );

  const recommendation = useMemo(
    () => buildOnboardingRecommendations({
      region: selectedRegion,
      contentLanguages: selectedContentLanguages,
      preferredFormats: selectedFormats,
      sources,
      radioStations: RADIO_STATIONS,
    }),
    [selectedRegion, selectedContentLanguages, selectedFormats, sources],
  );

  const subscribedSet = useMemo(
    () => new Set(sources.filter(s => s.subscribed).map(s => s.id)),
    [sources],
  );
  const effectiveSourceCount = manualSourcesTouched && subscribedSet.size > 0
    ? subscribedSet.size
    : recommendation.sourceIds.length;

  const visibleRegions = useMemo(() => {
    if (showAllRegions) return USER_REGIONS;
    const base: UserRegion[] = ['DE', 'AT', 'CH', 'UK', 'US', 'FR'];
    return base.includes(selectedRegion) ? base : [selectedRegion, ...base.slice(0, 5)];
  }, [showAllRegions, selectedRegion]);

  const onboardingPacks = useMemo(() => {
    const primaryLang = selectedContentLanguages[0] ?? lang;
    return [...STARTER_PACKS]
      .filter(pack => pack.language === primaryLang || selectedContentLanguages.includes(pack.language as AppLanguage))
      .sort((a, b) => (b.language === primaryLang ? 1 : 0) - (a.language === primaryLang ? 1 : 0))
      .slice(0, 2);
  }, [selectedContentLanguages, lang]);

  const handleSelectRegion = (region: UserRegion) => {
    const defaultLang = getRegionDefaultLanguage(region);
    const nextLangs = selectedContentLanguages.includes(defaultLang)
      ? [defaultLang, ...selectedContentLanguages.filter(l => l !== defaultLang)]
      : [defaultLang];
    onPreferences({ ...preferences, region, contentLanguages: nextLangs, language: defaultLang });
  };

  const handleToggleContentLanguage = (code: AppLanguage) => {
    const exists = selectedContentLanguages.includes(code);
    const next = exists
      ? (selectedContentLanguages.length > 1 ? selectedContentLanguages.filter(l => l !== code) : selectedContentLanguages)
      : [...selectedContentLanguages, code];
    onPreferences({ ...preferences, region: selectedRegion, contentLanguages: next, language: next[0] });
  };

  const handleToggleFormat = (fmt: ContentFormat) => {
    const exists = selectedFormats.includes(fmt);
    const next = exists
      ? (selectedFormats.length > 1 ? selectedFormats.filter(f => f !== fmt) : selectedFormats)
      : [...selectedFormats, fmt];
    onPreferences({ ...preferences, region: selectedRegion, contentLanguages: selectedContentLanguages, preferredFormats: next });
  };

  const completeWithTailoredSelection = (after?: () => void) => {
    const finalSourceIds = manualSourcesTouched && subscribedSet.size > 0
      ? [...subscribedSet]
      : recommendation.sourceIds;

    if (onCompleteTailored) {
      onCompleteTailored({
        region: selectedRegion,
        contentLanguages: selectedContentLanguages,
        preferredFormats: selectedFormats,
        sourceIds: finalSourceIds,
        radioFavoriteIds: recommendation.radioFavoriteIds,
        enablePodcastsFormat: recommendation.enablePodcastsFormat,
      });
    } else {
      onPreferences({ ...preferences, region: selectedRegion, contentLanguages: selectedContentLanguages, preferredFormats: selectedFormats });
      if (!manualSourcesTouched || subscribedSet.size === 0) onSetSourceSubscriptions(recommendation.sourceIds, true);
      onFinish();
    }
    after?.();
  };

  const stepTitles = [t('onboardingTitle0'), t('onboardingFormatsTitle'), t('onboardingTitle2')];
  const stepDescs = [t('onboardingDesc0'), t('onboardingFormatsDesc'), t('onboardingDesc2')];

  return (
    <main className="onboarding">
      <div className="flex items-center justify-between gap-4">
        <span className="onboarding-step-icon"><StepIcon size={30} aria-hidden="true" /></span>
        <div className="flex items-center gap-1.5" aria-label={t('onboardingStepAria', { current: step + 1, total: 3 })} role="img">
          {[0, 1, 2].map(index => <span key={index} className="onboarding-progress" data-current={index === step} />)}
        </div>
      </div>

      <div key={step} className="screen-entry space-y-5">
        <div className="space-y-3">
          <p className="text-sm font-bold tracking-wide text-[var(--accent)]">OpenNews</p>
          <h1 ref={title} tabIndex={-1} className="screen-title">{stepTitles[step]}</h1>
          <p className="leading-relaxed text-[var(--muted)]">{stepDescs[step]}</p>
        </div>

        {step === 0 && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-1">
                <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingRegionLabel')}</p>
                <span className="text-[11px] text-[var(--muted)]">{t('onboardingRegionDetected')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t('onboardingRegionLabel')}>
                {visibleRegions.map(code => {
                  const active = selectedRegion === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      data-region-code={code}
                      aria-pressed={active}
                      onClick={() => handleSelectRegion(code)}
                      className={`source-card flex min-h-[46px] items-center justify-between gap-2.5 rounded-2xl border px-3 py-2 text-left ${
                        active ? '!border-[var(--accent)] !bg-[var(--accent)] !text-[var(--accent-ink)]' : ''
                      }`}
                      data-selected={active || undefined}
                    >
                      <span className={`min-w-0 truncate text-[13px] font-semibold leading-tight ${active ? 'text-[var(--accent-ink)]' : 'text-[var(--ink)]'}`}>{getRegionName(code, lang)}</span>
                      <span className={`shrink-0 text-[10.5px] font-bold tracking-wider ${active ? 'text-[var(--accent-ink)]/80' : 'text-[var(--muted)]'}`}>{formatRegionBadge(code)}</span>
                    </button>
                  );
                })}
              </div>
              {USER_REGIONS.length > 6 && (
                <button
                  type="button"
                  aria-expanded={showAllRegions}
                  onClick={() => setShowAllRegions(prev => !prev)}
                  className="choice-pill text-xs text-[var(--muted)]"
                >
                  {showAllRegions ? t('lessLabel') : `${t('moreLabel')} (+${USER_REGIONS.length - visibleRegions.length})`}
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingContentLangsLabel')}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t('onboardingContentLangsLabel')}>
                {APP_LANGUAGES.map(item => {
                  const active = selectedContentLanguages.includes(item.code);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      data-content-lang={item.code}
                      aria-pressed={active}
                      onClick={() => handleToggleContentLanguage(item.code)}
                      className={`source-card flex min-h-[46px] items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left ${
                        active ? '!border-[var(--accent)] !bg-[var(--accent)] !text-[var(--accent-ink)]' : ''
                      }`}
                      data-selected={active || undefined}
                    >
                      <span className={`text-sm font-semibold ${active ? 'text-[var(--accent-ink)]' : 'text-[var(--ink)]'}`}>{item.label}</span>
                      <span className={`text-[11px] font-bold tracking-wider ${active ? 'text-[var(--accent-ink)]/80' : 'text-[var(--muted)]'}`}>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--muted)]">{volumeCopy.heading}</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label={volumeCopy.heading}>
                {(['short', 'normal', 'detailed'] as const).map(size => {
                  const active = selectedEditionSize === size;
                  const label = size === 'short' ? volumeCopy.short : size === 'normal' ? volumeCopy.normal : volumeCopy.detailed;
                  return (
                    <button
                      key={size}
                      type="button"
                      data-edition-size={size}
                      aria-pressed={active}
                      data-selected={active || undefined}
                      onClick={() => onPreferences({ ...preferences, editionSize: size })}
                      className={`source-card flex min-h-[54px] flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center ${
                        active ? '!border-[var(--accent)] !bg-[var(--accent)] !text-[var(--accent-ink)]' : ''
                      }`}
                    >
                      <span className={`text-sm font-bold ${active ? 'text-[var(--accent-ink)]' : 'text-[var(--ink)]'}`}>{label}</span>
                      <span className={`text-[11px] font-medium tabular-nums ${active ? 'text-[var(--accent-ink)]/80' : 'text-[var(--muted)]'}`}>
                        {volumeCopy.stories(EDITION_SIZES[size].storyCount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={t('onboardingFormatsTitle')}>
              {FORMAT_CARD_META.map(({ id, icon: Icon, descKey }) => {
                const active = selectedFormats.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    data-format-option={id}
                    aria-pressed={active}
                    data-selected={active || undefined}
                    onClick={() => handleToggleFormat(id)}
                    className="source-card flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        active ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--control)] text-[var(--muted)]'
                      }`}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--ink)]">{getFormatLabel(id, lang)}</p>
                        <p className="text-xs text-[var(--muted)]">{t(descKey)}</p>
                      </div>
                    </div>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      active ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--control)] text-[var(--muted)]'
                    }`}>
                      {active ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="status"
              data-testid="onboarding-auto-summary"
              className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink)] tabular-nums"
            >
              {t('onboardingAutoSummary', {
                sources: effectiveSourceCount,
                stations: recommendation.radioFavoriteIds.length,
              })}
            </div>

            {onboardingPacks.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[var(--muted)]">{t('onboardingCustomizePacks')}</span>
                <div className="grid grid-cols-1 gap-2">
                  {onboardingPacks.map(pack => {
                    const allActive = pack.sourceIds.every(id => subscribedSet.has(id));
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        aria-pressed={allActive}
                        data-selected={allActive || undefined}
                        onClick={() => {
                          setManualSourcesTouched(true);
                          if (onApplyStarterPack) onApplyStarterPack(pack, !allActive);
                          else onSetSourceSubscriptions([...pack.sourceIds], !allActive);
                        }}
                        className="source-pack-card article-card-interactive flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--ink)]">{pack.label}</p>
                          <p className="truncate text-xs text-[var(--muted)]">{pack.subtitle}</p>
                        </div>
                        <span
                          className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold ${
                            allActive ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--control)] text-[var(--ink)]'
                          }`}
                        >
                          {allActive ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                          {allActive ? t('sourcesStarterApplied') : pack.sourceIds.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="text-xs text-[var(--muted)]">{t('onboardingAllSourcesHint')}</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <section className="settings-group space-y-3 p-4" aria-labelledby="onboarding-ai-heading" data-testid="onboarding-ai-step">
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 id="onboarding-ai-heading" className="text-sm font-bold leading-snug text-[var(--ink)]">{volumeCopy.aiTitle}</h2>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300">
                  <ShieldCheck size={12} aria-hidden="true" />
                  <span>{volumeCopy.privacyBadge}</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--muted)]">{volumeCopy.aiDesc}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={volumeCopy.aiTitle}>
                {([
                  ['auto-private', volumeCopy.aiAuto],
                  ['off', volumeCopy.aiOff],
                ] as const).map(([mode, label]) => {
                  const active = selectedAIMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      data-ai-mode={mode}
                      aria-pressed={active}
                      data-selected={active || undefined}
                      onClick={() => onPreferences({ ...preferences, aiMode: mode })}
                      className={`source-card flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-center text-xs font-semibold ${
                        active ? '!border-[var(--accent)] !bg-[var(--accent)] !text-[var(--accent-ink)]' : 'text-[var(--ink)]'
                      }`}
                    >
                      {active && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            <TopicChoices topics={preferences.topics} onChange={topics => onPreferences({ ...preferences, topics })} />
            <ThemeChoices {...appearance} />
            <div className="settings-group space-y-2 p-4">
              <p className="text-xs font-bold tracking-wide text-[var(--accent)]">{t('onboardingPreview')}</p>
              <p className="text-lg font-bold tracking-tight">
                {formatRegionBadge(selectedRegion)} · {getRegionName(selectedRegion, lang)}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {selectedContentLanguages.map(c => APP_LANGUAGES.find(l => l.code === c)?.label ?? c).join(', ')} ·{' '}
                {selectedFormats.map(f => getFormatLabel(f, lang)).join(', ')}
              </p>
              <p className="text-xs font-semibold text-[var(--ink)] tabular-nums">
                {t('onboardingAutoSummary', {
                  sources: effectiveSourceCount,
                  stations: recommendation.radioFavoriteIds.length,
                })}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="onboarding-actions space-y-2.5">
        {step === 0 && (
          <div className="space-y-2 rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] p-3.5">
            <p className="text-xs font-medium text-[var(--ink)] tabular-nums">
              {t('onboardingInstantHint', {
                region: getRegionName(selectedRegion, lang),
                count: effectiveSourceCount,
              })}
            </p>
            <button
              type="button"
              data-testid="onboarding-instant-start"
              className="primary-action w-full"
              onClick={() => completeWithTailoredSelection()}
            >
              {t('onboardingInstantStart')} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
        <button
          className={step === 0 ? 'choice-pill w-full justify-center py-2.5 text-sm font-semibold' : 'primary-action w-full'}
          type="button"
          onClick={() => (step < 2 ? setStep(step + 1) : completeWithTailoredSelection())}
        >
          {step === 2 ? t('onboardingStart') : t('onboardingNext')} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <div className="flex flex-wrap justify-between gap-2">
          {step > 0 && <button className="choice-pill" type="button" onClick={() => setStep(step - 1)}>{t('back')}</button>}
          <div className="flex flex-wrap gap-2">
            {step === 2 && (
              <button
                className="choice-pill"
                type="button"
                onClick={() => completeWithTailoredSelection()}
              >
                {t('onboardingSkip')}
              </button>
            )}
            <button
              className="choice-pill"
              type="button"
              onClick={() => completeWithTailoredSelection(step === 2 ? onConfigure : undefined)}
            >
              {step === 2 ? t('onboardingMoreSettings') : t('onboardingSkip')}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
