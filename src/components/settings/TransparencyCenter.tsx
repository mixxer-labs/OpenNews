import { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { clearAIResults } from '../../lib/ai/aiCache';
import { clearAllAIConsents } from '../../lib/ai/aiConsent';
import { clearAIFeedbackLog, getAIFeedbackLog } from '../../lib/ai/aiFeedback';
import { useI18n } from '../../lib/i18n/i18n';
import { clearTransferLog } from '../../lib/storage/transparencyLog';
import type { AppLanguage } from '../../types/news';

const CENTER_COPY: Record<AppLanguage, {
  title: string;
  subtitle: string;
  matrixTitle: string;
  rowFeeds: string;
  rowFeedsWhere: string;
  rowSummaryLocal: string;
  rowSummaryLocalWhere: string;
  rowRelated: string;
  rowRelatedWhere: string;
  rowTts: string;
  rowTtsWhere: string;
  localOnlyNote: string;
  cacheTitle: string;
  clearCache: string;
  cacheCleared: string;
  resetAll: string;
  resetDone: string;
}> = {
  de: {
    title: 'Was passiert mit meinen Daten?',
    subtitle: 'Live-Übersicht über lokale KI, Vorlesen und gespeicherte Caches.',
    matrixTitle: 'Wo laufen die Funktionen?',
    rowFeeds: 'Feeds, Suche & Ranking',
    rowFeedsWhere: 'Auf deinem Gerät (kein Tracking, kein Konto)',
    rowSummaryLocal: 'Story in 30 Sekunden & Was ist neu?',
    rowSummaryLocalWhere: 'Ausschließlich auf deinem Gerät (lokales Modell / Auszug)',
    rowRelated: 'Mehr wie das / Ähnliche Storys',
    rowRelatedWhere: 'Auf deinem Gerät',
    rowTts: 'Vorlesen (Systemstimme)',
    rowTtsWhere: 'Ausschließlich auf deinem Gerät',
    localOnlyNote: 'Keine Cloud-KI, keine API-Schlüssel: Artikeltexte verlassen dein Gerät für Zusammenfassungen oder Vorlesen niemals.',
    cacheTitle: 'Lokale KI-Zwischenspeicher & Hinweise',
    clearCache: 'KI-Cache & Meldungen löschen',
    cacheCleared: 'Lokaler KI-Cache und Feedback gelöscht.',
    resetAll: 'KI-Cache & Verlauf zurücksetzen',
    resetDone: 'KI-Cache, Feedback und Verlauf wurden gelöscht.',
  },
  en: {
    title: 'What happens to my data?',
    subtitle: 'Live overview of on-device AI, speech, and local caches.',
    matrixTitle: 'Where do features run?',
    rowFeeds: 'Feeds, search & ranking',
    rowFeedsWhere: 'On your device (no tracking, no account)',
    rowSummaryLocal: 'Story in 30 seconds & What’s new?',
    rowSummaryLocalWhere: 'Strictly on your device (local model / extract)',
    rowRelated: 'More like this / Related stories',
    rowRelatedWhere: 'On your device',
    rowTts: 'Read aloud (system voice)',
    rowTtsWhere: 'Strictly on your device',
    localOnlyNote: 'No cloud AI, no API keys: article text never leaves your device for summaries or speech.',
    cacheTitle: 'Local AI cache & feedback',
    clearCache: 'Clear AI cache & reports',
    cacheCleared: 'Local AI cache and feedback cleared.',
    resetAll: 'Reset AI cache & log',
    resetDone: 'AI cache, feedback, and transfer log removed.',
  },
  fr: {
    title: 'Que deviennent mes données ?',
    subtitle: 'Aperçu en direct de l’IA locale, de la voix et des caches.',
    matrixTitle: 'Où s’exécutent les fonctions ?',
    rowFeeds: 'Flux, recherche et classement',
    rowFeedsWhere: 'Sur votre appareil (sans suivi ni compte)',
    rowSummaryLocal: 'Résumé 30 s et Nouveautés',
    rowSummaryLocalWhere: 'Uniquement sur votre appareil',
    rowRelated: 'Articles similaires',
    rowRelatedWhere: 'Sur votre appareil',
    rowTts: 'Lecture vocale (système)',
    rowTtsWhere: 'Uniquement sur votre appareil',
    localOnlyNote: 'Aucune IA cloud ni clé API : les articles ne quittent jamais votre appareil.',
    cacheTitle: 'Cache IA local et signalements',
    clearCache: 'Effacer le cache IA',
    cacheCleared: 'Cache IA local effacé.',
    resetAll: 'Réinitialiser le cache et le journal',
    resetDone: 'Cache IA, retours et journal supprimés.',
  },
  es: {
    title: '¿Qué ocurre con mis datos?',
    subtitle: 'Resumen en vivo de IA local, voz y caché.',
    matrixTitle: '¿Dónde se ejecuta cada función?',
    rowFeeds: 'Fuentes, búsqueda y orden',
    rowFeedsWhere: 'En tu dispositivo (sin rastreo ni cuenta)',
    rowSummaryLocal: 'Resumen 30 s y Novedades',
    rowSummaryLocalWhere: 'Solo en tu dispositivo',
    rowRelated: 'Más como esto',
    rowRelatedWhere: 'En tu dispositivo',
    rowTts: 'Leer en voz alta (sistema)',
    rowTtsWhere: 'Solo en tu dispositivo',
    localOnlyNote: 'Sin IA en la nube ni claves API: el texto nunca sale de tu dispositivo.',
    cacheTitle: 'Caché IA local y avisos',
    clearCache: 'Borrar caché IA',
    cacheCleared: 'Caché IA local borrada.',
    resetAll: 'Restablecer caché y registro',
    resetDone: 'Caché IA, avisos y registro eliminados.',
  },
  it: {
    title: 'Cosa succede ai miei dati?',
    subtitle: 'Panoramica live di IA locale, voce e cache.',
    matrixTitle: 'Dove vengono eseguite le funzioni?',
    rowFeeds: 'Feed, ricerca e classifica',
    rowFeedsWhere: 'Sul tuo dispositivo (senza tracciamento)',
    rowSummaryLocal: 'Riassunto 30 s e Novità',
    rowSummaryLocalWhere: 'Solo sul tuo dispositivo',
    rowRelated: 'Notizie simili',
    rowRelatedWhere: 'Sul tuo dispositivo',
    rowTts: 'Lettura vocale (sistema)',
    rowTtsWhere: 'Solo sul tuo dispositivo',
    localOnlyNote: 'Nessuna IA cloud né chiavi API: i testi non lasciano mai il dispositivo.',
    cacheTitle: 'Cache IA locale e segnalazioni',
    clearCache: 'Cancella cache IA',
    cacheCleared: 'Cache IA locale cancellata.',
    resetAll: 'Ripristina cache e registro',
    resetDone: 'Cache IA, segnalazioni e registro rimossi.',
  },
  pt: {
    title: 'O que acontece aos meus dados?',
    subtitle: 'Resumo em direto da IA local, voz e cache.',
    matrixTitle: 'Onde correm as funcionalidades?',
    rowFeeds: 'Feeds, pesquisa e ranking',
    rowFeedsWhere: 'No teu dispositivo (sem rastreio)',
    rowSummaryLocal: 'Resumo 30 s e Novidades',
    rowSummaryLocalWhere: 'Apenas no teu dispositivo',
    rowRelated: 'Mais como isto',
    rowRelatedWhere: 'No teu dispositivo',
    rowTts: 'Ler em voz alta (sistema)',
    rowTtsWhere: 'Apenas no teu dispositivo',
    localOnlyNote: 'Sem IA na nuvem nem chaves API: os textos nunca saem do dispositivo.',
    cacheTitle: 'Cache IA local e avisos',
    clearCache: 'Limpar cache IA',
    cacheCleared: 'Cache IA local limpa.',
    resetAll: 'Repor cache e registo',
    resetDone: 'Cache IA, avisos e registo removidos.',
  },
};

export function TransparencyCenter({ onFullReset }: { onFullReset?: () => void }) {
  const { lang } = useI18n();
  const copy = CENTER_COPY[lang] ?? CENTER_COPY.de;
  const [feedbackCount, setFeedbackCount] = useState(() => getAIFeedbackLog().length);
  const [status, setStatus] = useState('');

  const handleClearCache = async () => {
    await clearAIResults().catch(() => {});
    clearAIFeedbackLog();
    setFeedbackCount(0);
    setStatus(copy.cacheCleared);
  };

  const handleFullReset = async () => {
    await clearAIResults().catch(() => {});
    clearAllAIConsents();
    clearAIFeedbackLog();
    clearTransferLog();
    setFeedbackCount(0);
    setStatus(copy.resetDone);
    onFullReset?.();
  };

  return (
    <section
      data-testid="transparency-center"
      className="settings-group p-5 space-y-4"
      aria-labelledby="transparency-center-heading"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
        <div>
          <h3 id="transparency-center-heading" className="text-sm font-bold text-[var(--ink)]">{copy.title}</h3>
          <p className="text-xs text-[var(--muted)]">{copy.subtitle}</p>
        </div>
      </div>

      <div className="space-y-1.5 text-xs">
        <p className="font-semibold text-[var(--ink)]">{copy.matrixTitle}</p>
        <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {[
            [copy.rowFeeds, copy.rowFeedsWhere],
            [copy.rowSummaryLocal, copy.rowSummaryLocalWhere],
            [copy.rowRelated, copy.rowRelatedWhere],
            [copy.rowTts, copy.rowTtsWhere],
          ].map(([label, where]) => (
            <div key={label} className="rounded-xl border border-[var(--line)] bg-[var(--panel-2,var(--control))]/40 px-3 py-2">
              <dt className="font-semibold text-[var(--ink)]">{label}</dt>
              <dd className="text-[var(--muted)]">{where}</dd>
            </div>
          ))}
        </dl>
        <p className="pt-1 text-xs text-[var(--muted)]" data-testid="transparency-consents-empty">{copy.localOnlyNote}</p>
      </div>

      <div className="space-y-2 border-t border-[var(--line)] pt-3">
        <p className="text-xs font-semibold text-[var(--ink)]">
          {copy.cacheTitle} ({feedbackCount})
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="transparency-clear-cache"
            onClick={() => void handleClearCache()}
            className="choice-pill inline-flex min-h-[44px] items-center gap-1.5 text-xs"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>{copy.clearCache}</span>
          </button>
          <button
            type="button"
            data-testid="transparency-full-reset"
            onClick={() => void handleFullReset()}
            className="choice-pill inline-flex min-h-[44px] items-center gap-1.5 text-xs text-rose-700 dark:text-rose-400"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>{copy.resetAll}</span>
          </button>
        </div>
        {status && (
          <p role="status" data-testid="transparency-center-status" className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {status}
          </p>
        )}
      </div>
    </section>
  );
}
