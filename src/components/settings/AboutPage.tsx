import { useI18n } from '../../lib/i18n/i18n';
import { formatBuildInfo } from '../../lib/platform/appVersion';
import type { AppLanguage } from '../../types/news';

const PRIVACY_LINK_LABELS: Record<AppLanguage, string> = {
  de: 'Was passiert mit meinen Daten?',
  en: 'What happens to my data?',
  fr: 'Que deviennent mes données ?',
  es: '¿Qué ocurre con mis datos?',
  it: 'Cosa succede ai miei dati?',
  pt: 'O que acontece aos meus dados?',
};

export function AboutPage({
  sourceUrl,
  privacyUrl,
  imprintUrl,
  onOpenPrivacy,
}: {
  sourceUrl: string;
  privacyUrl: string;
  imprintUrl: string;
  onOpenPrivacy?: () => void;
}) {
  const { t, lang } = useI18n();
  return (
    <div className="settings-group p-5 space-y-3 leading-relaxed">
      <p className="font-semibold">OpenNews</p>
      <p className="text-xs font-mono text-[var(--muted)]" data-testid="about-app-version">
        {formatBuildInfo()}
      </p>
      <p className="text-sm text-[var(--muted)]">Copyright (c) 2026 Manuel Blasaditsch</p>
      <p className="text-sm">{t('settingsAboutLicense')}</p>
      {onOpenPrivacy && (
        <button
          type="button"
          data-testid="about-open-transparency"
          onClick={onOpenPrivacy}
          className="choice-pill min-h-[40px] text-xs font-semibold"
        >
          {PRIVACY_LINK_LABELS[lang] ?? PRIVACY_LINK_LABELS.de}
        </button>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a className="underline" href={sourceUrl} target="_blank" rel="noopener noreferrer">{t('settingsSourceCode')}</a>
        <a className="underline" href={`${sourceUrl}/blob/main/THIRD_PARTY_NOTICES.md`} target="_blank" rel="noopener noreferrer">{t('settingsAboutThirdPartyNotices')}</a>
        <a className="underline" href={privacyUrl} target="_blank" rel="noopener noreferrer">{t('settingsPrivacyPolicy')}</a>
        <a className="underline" href={imprintUrl} target="_blank" rel="noopener noreferrer">{t('settingsImprint')}</a>
      </p>
    </div>
  );
}
