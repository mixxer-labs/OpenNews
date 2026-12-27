import { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { clearAIResults } from '../../lib/ai/aiCache';
import { clearAllAIConsents, listAIConsents, revokeAIConsent, type AIConsentRecord } from '../../lib/ai/aiConsent';
import { clearAIFeedbackLog, getAIFeedbackLog } from '../../lib/ai/aiFeedback';
import { useI18n } from '../../lib/i18n/i18n';
import { removeSecureSecret } from '../../lib/storage/secureSecrets';
import { clearTransferLog } from '../../lib/storage/transparencyLog';
import { clearWebSecretVault, writeWebSecret } from '../../lib/storage/webSecretStorage';
import type { AppLanguage } from '../../types/news';

const CENTER_COPY: Record<AppLanguage, {
  title: string;
  subtitle: string;
  matrixTitle: string;
  rowFeeds: string;
  rowFeedsWhere: string;
  rowSummaryLocal: string;
  rowSummaryLocalWhere: string;
  rowCloudAi: string;
  rowCloudAiWhere: string;
  rowRelated: string;
  rowRelatedWhere: string;
  rowTts: string;
  rowTtsWhere: string;
  consentsTitle: string;
  consentsEmpty: string;
  revoke: string;
  cacheTitle: string;
  clearCache: string;
  cacheCleared: string;
  resetAll: string;
  resetDone: string;
}> = {
  de: {
    title: 'Was passiert mit meinen Daten?',
    subtitle: 'Live-Übersicht über lokale KI, erteilte Zustimmungen und gespeicherte Caches.',
    matrixTitle: 'Wo laufen die Funktionen?',
    rowFeeds: 'Feeds, Suche & Ranking',
    rowFeedsWhere: 'Auf deinem Gerät (kein Tracking, kein Konto)',
    rowSummaryLocal: 'Story in 30 Sekunden & Was ist neu?',
    rowSummaryLocalWhere: 'Auf deinem Gerät (Gemini Nano / Browser-KI / Auszug)',
    rowCloudAi: 'Optionale Cloud-KI (BYOK)',
    rowCloudAiWhere: 'Sendet nur nach Zustimmung an den gewählten Anbieter',
    rowRelated: 'Mehr wie das / Ähnliche Storys',
    rowRelatedWhere: 'Auf deinem Gerät (TF-IDF / Embeddings)',
    rowTts: 'Vorlesen (Systemstimme)',
    rowTtsWhere: 'Auf deinem Gerät',
    consentsTitle: 'Aktive KI-Zustimmungen',
    consentsEmpty: 'Keine Cloud-KI-Zustimmung erteilt. Es verlassen keine Artikeltexte das Gerät.',
    revoke: 'Widerrufen',
    cacheTitle: 'Lokale KI-Zwischenspeicher & Hinweise',
    clearCache: 'KI-Cache & Meldungen löschen',
    cacheCleared: 'Lokaler KI-Cache und Feedback gelöscht.',
    resetAll: 'Alles zurücksetzen (inkl. Schlüssel & Zustimmungen)',
    resetDone: 'Schlüssel, Zustimmungen, KI-Cache und Verlauf wurden gelöscht.',
  },
  en: {
    title: 'What happens to my data?',
    subtitle: 'Live overview of on-device AI, active provider consents, and local caches.',
    matrixTitle: 'Where do features run?',
    rowFeeds: 'Feeds, search & ranking',
    rowFeedsWhere: 'On your device (no tracking, no account)',
    rowSummaryLocal: 'Story in 30 seconds & What’s new?',
    rowSummaryLocalWhere: 'On your device (Gemini Nano / Browser AI / extract)',
    rowCloudAi: 'Optional cloud AI (BYOK)',
    rowCloudAiWhere: 'Sent only after explicit consent to your chosen provider',
    rowRelated: 'More like this / Related stories',
    rowRelatedWhere: 'On your device (TF-IDF / embeddings)',
    rowTts: 'Read aloud (system voice)',
    rowTtsWhere: 'On your device',
    consentsTitle: 'Active AI consents',
    consentsEmpty: 'No cloud AI consent active. No article text leaves your device.',
    revoke: 'Revoke',
    cacheTitle: 'Local AI cache & feedback',
    clearCache: 'Clear AI cache & reports',
    cacheCleared: 'Local AI cache and feedback cleared.',
    resetAll: 'Reset everything (incl. keys & consents)',
    resetDone: 'Keys, consents, AI cache, and transfer log removed.',
  },
  fr: {
    title: 'Que deviennent mes données ?',
    subtitle: 'Aperçu en direct de l’IA locale, des consentements et des caches.',
    matrixTitle: 'Où s’exécutent les fonctions ?',
    rowFeeds: 'Flux, recherche et classement',
    rowFeedsWhere: 'Sur votre appareil (sans suivi ni compte)',
    rowSummaryLocal: 'Résumé 30 s et Nouveautés',
    rowSummaryLocalWhere: 'Sur votre appareil',
    rowCloudAi: 'IA cloud optionnelle (BYOK)',
    rowCloudAiWhere: 'Envoyé uniquement après accord explicite',
    rowRelated: 'Articles similaires',
    rowRelatedWhere: 'Sur votre appareil (TF-IDF)',
    rowTts: 'Lecture vocale (système)',
    rowTtsWhere: 'Sur votre appareil',
    consentsTitle: 'Consentements IA actifs',
    consentsEmpty: 'Aucun consentement cloud actif.',
    revoke: 'Révoquer',
    cacheTitle: 'Cache IA local et signalements',
    clearCache: 'Effacer le cache IA',
    cacheCleared: 'Cache IA local effacé.',
    resetAll: 'Tout réinitialiser (clés et consentements inclus)',
    resetDone: 'Clés, consentements, cache et journal supprimés.',
  },
  es: {
    title: '¿Qué ocurre con mis datos?',
    subtitle: 'Resumen en vivo de IA local, consentimientos y caché.',
    matrixTitle: '¿Dónde se ejecuta cada función?',
    rowFeeds: 'Fuentes, búsqueda y orden',
    rowFeedsWhere: 'En tu dispositivo (sin rastreo ni cuenta)',
    rowSummaryLocal: 'Resumen 30 s y Novedades',
    rowSummaryLocalWhere: 'En tu dispositivo',
    rowCloudAi: 'IA en la nube opcional (BYOK)',
    rowCloudAiWhere: 'Solo se envía tras tu consentimiento explícito',
    rowRelated: 'Más como esto',
    rowRelatedWhere: 'En tu dispositivo (TF-IDF)',
    rowTts: 'Leer en voz alta (sistema)',
    rowTtsWhere: 'En tu dispositivo',
    consentsTitle: 'Consentimientos IA activos',
    consentsEmpty: 'No hay consentimientos en la nube activos.',
    revoke: 'Revocar',
    cacheTitle: 'Caché IA local y avisos',
    clearCache: 'Borrar caché IA',
    cacheCleared: 'Caché IA local borrada.',
    resetAll: 'Restablecer todo (claves y consentimientos)',
    resetDone: 'Claves, consentimientos, caché y registro eliminados.',
  },
  it: {
    title: 'Cosa succede ai miei dati?',
    subtitle: 'Panoramica live di IA locale, consensi e cache.',
    matrixTitle: 'Dove vengono eseguite le funzioni?',
    rowFeeds: 'Feed, ricerca e classifica',
    rowFeedsWhere: 'Sul tuo dispositivo (senza tracciamento)',
    rowSummaryLocal: 'Riassunto 30 s e Novità',
    rowSummaryLocalWhere: 'Sul tuo dispositivo',
    rowCloudAi: 'IA cloud opzionale (BYOK)',
    rowCloudAiWhere: 'Inviato solo dopo consenso esplicito',
    rowRelated: 'Notizie simili',
    rowRelatedWhere: 'Sul tuo dispositivo (TF-IDF)',
    rowTts: 'Lettura vocale (sistema)',
    rowTtsWhere: 'Sul tuo dispositivo',
    consentsTitle: 'Consensi IA attivi',
    consentsEmpty: 'Nessun consenso cloud attivo.',
    revoke: 'Revoca',
    cacheTitle: 'Cache IA locale e segnalazioni',
    clearCache: 'Cancella cache IA',
    cacheCleared: 'Cache IA locale cancellata.',
    resetAll: 'Ripristina tutto (chiavi e consensi inclusi)',
    resetDone: 'Chiavi, consensi, cache e registro rimossi.',
  },
  pt: {
    title: 'O que acontece aos meus dados?',
    subtitle: 'Resumo em direto da IA local, consentimentos e cache.',
    matrixTitle: 'Onde correm as funcionalidades?',
    rowFeeds: 'Feeds, pesquisa e ranking',
    rowFeedsWhere: 'No teu dispositivo (sem rastreio)',
    rowSummaryLocal: 'Resumo 30 s e Novidades',
    rowSummaryLocalWhere: 'No teu dispositivo',
    rowCloudAi: 'IA na nuvem opcional (BYOK)',
    rowCloudAiWhere: 'Enviado apenas após consentimento explícito',
    rowRelated: 'Mais como isto',
    rowRelatedWhere: 'No teu dispositivo (TF-IDF)',
    rowTts: 'Ler em voz alta (sistema)',
    rowTtsWhere: 'No teu dispositivo',
    consentsTitle: 'Consentimentos IA ativos',
    consentsEmpty: 'Nenhum consentimento na nuvem ativo.',
    revoke: 'Revogar',
    cacheTitle: 'Cache IA local e avisos',
    clearCache: 'Limpar cache IA',
    cacheCleared: 'Cache IA local limpa.',
    resetAll: 'Repor tudo (chaves e consentimentos)',
    resetDone: 'Chaves, consentimentos, cache e registo removidos.',
  },
};

export function TransparencyCenter({ onFullReset }: { onFullReset?: () => void }) {
  const { lang } = useI18n();
  const copy = CENTER_COPY[lang] ?? CENTER_COPY.de;
  const [consents, setConsents] = useState<AIConsentRecord[]>(() => listAIConsents());
  const [feedbackCount, setFeedbackCount] = useState(() => getAIFeedbackLog().length);
  const [status, setStatus] = useState('');

  const handleRevoke = (record: AIConsentRecord) => {
    revokeAIConsent(record.providerId);
    setConsents(listAIConsents());
  };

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
    writeWebSecret('ai_api_key', '');
    writeWebSecret('tts_api_key', '');
    clearWebSecretVault();
    await Promise.all([
      removeSecureSecret('ai_api_key').catch(() => {}),
      removeSecureSecret('tts_api_key').catch(() => {}),
    ]);
    setConsents([]);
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
            [copy.rowCloudAi, copy.rowCloudAiWhere],
            [copy.rowRelated, copy.rowRelatedWhere],
            [copy.rowTts, copy.rowTtsWhere],
          ].map(([label, where]) => (
            <div key={label} className="rounded-xl border border-[var(--line)] bg-[var(--panel-2,var(--control))]/40 px-3 py-2">
              <dt className="font-semibold text-[var(--ink)]">{label}</dt>
              <dd className="text-[var(--muted)]">{where}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-2 border-t border-[var(--line)] pt-3">
        <p className="text-xs font-semibold text-[var(--ink)]">{copy.consentsTitle}</p>
        {consents.length === 0 ? (
          <p className="text-xs text-[var(--muted)]" data-testid="transparency-consents-empty">{copy.consentsEmpty}</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {consents.map(c => (
              <li key={c.providerId} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2">
                <span className="font-medium text-[var(--ink)]">
                  {c.providerId} ({c.path})
                </span>
                <button
                  type="button"
                  data-testid={`revoke-consent-${c.providerId}`}
                  onClick={() => handleRevoke(c)}
                  className="choice-pill min-h-[36px] px-3 text-xs"
                >
                  {copy.revoke}
                </button>
              </li>
            ))}
          </ul>
        )}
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
