import { useState } from 'react';
import { Download, Eye, ShieldCheck, Trash2 } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import {
  clearTransferLog,
  getTransferLog,
  type TransferLogEntry,
} from '../../lib/storage/transparencyLog';
import type { AppLanguage } from '../../types/news';

const DATE_LOCALES: Record<AppLanguage, string> = {
  de: 'de-DE',
  en: 'en-GB',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-PT',
};

const EXPORT_COPY: Record<AppLanguage, { exportJson: string }> = {
  de: { exportJson: 'Protokoll als JSON exportieren' },
  en: { exportJson: 'Export log as JSON' },
  fr: { exportJson: 'Exporter en JSON' },
  es: { exportJson: 'Exportar como JSON' },
  it: { exportJson: 'Esporta come JSON' },
  pt: { exportJson: 'Exportar como JSON' },
};

/**
 * Transparenz-Log (Issue #274, erweitert in v0.6.0): zeigt lokal, wann zuletzt was wohin ging –
 * Zeitpunkt und Empfänger, ohne Inhalte. Unterstützt JSON-Export und vollständiges Löschen.
 */
export function TransparencyLogSection() {
  const { t, lang } = useI18n();
  const [entries, setEntries] = useState<TransferLogEntry[]>(() => getTransferLog());
  const exportCopy = EXPORT_COPY[lang] ?? EXPORT_COPY.de;

  const clear = () => {
    clearTransferLog();
    setEntries([]);
  };

  const exportJson = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), entries }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `opennews-transparency-log-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const pathLabel = (entry: TransferLogEntry): string =>
    entry.path === 'server' ? t('privacyPathServer')
      : entry.path === 'direct' ? t('privacyPathDirect')
        : t('privacyPathDevice');

  const categoryText = (entry: TransferLogEntry): string => {
    switch (entry.category) {
      case 'feed': return t('privacyCategoryFeed');
      case 'feed-direct': return t('privacyCategoryFeedDirect');
      case 'extract': return t('privacyCategoryExtract');
      case 'ai': return t('privacyCategoryAi');
      case 'tts': return t('privacyCategoryTts');
      default: return entry.category;
    }
  };

  return (
    <div className="settings-group p-5 space-y-3" data-testid="transparency-log-section">
      <div className="flex items-center gap-3">
        <Eye className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[var(--ink)]">{t('privacyTransparencyTitle')}</h3>
      </div>
      <p className="text-xs leading-relaxed text-[var(--muted)]">{t('privacyTransparencyHelp')}</p>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--muted)]" data-testid="transparency-log-empty">{t('privacyTransparencyEmpty')}</p>
      ) : (
        <>
          <ul className="space-y-1.5 text-sm" data-testid="transparency-log-list">
            {entries.slice(0, 30).map((entry, index) => (
              <li key={`${entry.at}:${index}`} className="flex flex-wrap items-baseline gap-x-2">
                <time className="text-xs text-[var(--muted)]" dateTime={new Date(entry.at).toISOString()}>
                  {new Date(entry.at).toLocaleString(DATE_LOCALES[lang] ?? 'en-GB')}
                </time>
                <span className="font-medium text-[var(--ink)]">{categoryText(entry)}</span>
                <span className="text-[var(--muted)]">→ {entry.recipient} ({pathLabel(entry)})</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="transparency-log-export"
              className="choice-pill inline-flex min-h-[44px] items-center gap-1.5"
              onClick={exportJson}
            >
              <Download size={14} aria-hidden="true" />
              <span>{exportCopy.exportJson}</span>
            </button>
            <button
              type="button"
              data-testid="transparency-log-clear"
              className="choice-pill inline-flex min-h-[44px] items-center gap-1.5"
              onClick={clear}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>{t('privacyTransparencyClear')}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export const AI_BADGE_ICON = ShieldCheck;
