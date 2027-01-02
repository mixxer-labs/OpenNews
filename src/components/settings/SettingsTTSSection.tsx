import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { claimAudioChannel, releaseAudioChannel } from '../../lib/audio/audioCoordinator';
import { buildNativeSpeechOptions, isAndroidNative, NativeSpeech } from '../../lib/audio/nativeSpeech';
import { getTTSSampleText } from '../../lib/audio/ttsClient';
import { useI18n } from '../../lib/i18n/i18n';
import { getSettingsCopy } from '../../lib/i18n/settingsCopy';
import type { AIProviderConfig, TTSProviderConfig } from '../../types/news';

interface SettingsTTSSectionProps {
  ttsConfig?: TTSProviderConfig;
  aiConfig?: AIProviderConfig;
  defaultExpandAdvanced?: boolean;
  onUpdateTTSConfig?: (config: TTSProviderConfig) => void;
}

export const SettingsTTSSection: React.FC<SettingsTTSSectionProps> = () => {
  const { lang, locale, t } = useI18n();
  const [testingTTS, setTestingTTS] = useState(false);
  const [ttsTestStatus, setTtsTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const claimTokenRef = useRef<number | undefined>(undefined);

  const stopPreview = useCallback(() => {
    if (isAndroidNative()) {
      void NativeSpeech.stop().catch(() => {});
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    releaseAudioChannel('tts-preview', claimTokenRef.current);
  }, []);

  useEffect(() => () => stopPreview(), [stopPreview]);

  const handleTestTTS = () => {
    const copy = getSettingsCopy(lang);
    stopPreview();
    claimTokenRef.current = claimAudioChannel('tts-preview', stopPreview);
    setTestingTTS(true);
    setTtsTestStatus(null);
    const sample = getTTSSampleText(lang, 'article');
    try {
      if (isAndroidNative()) {
        setTtsTestStatus({ ok: true, message: copy.ttsSystemPlaying });
        void NativeSpeech.speak(buildNativeSpeechOptions(sample, locale))
          .then(() => releaseAudioChannel('tts-preview', claimTokenRef.current))
          .catch(err => {
            releaseAudioChannel('tts-preview', claimTokenRef.current);
            setTtsTestStatus({
              ok: false,
              message: err instanceof Error ? err.message : copy.ttsTestFailed,
            });
          });
        return;
      }
      if (!('speechSynthesis' in window)) {
        releaseAudioChannel('tts-preview', claimTokenRef.current);
        setTtsTestStatus({ ok: false, message: copy.ttsSystemUnsupported });
        return;
      }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(sample);
      u.lang = locale;
      u.rate = 1;
      u.onend = () => releaseAudioChannel('tts-preview', claimTokenRef.current);
      u.onerror = () => releaseAudioChannel('tts-preview', claimTokenRef.current);
      window.speechSynthesis.speak(u);
      setTtsTestStatus({ ok: true, message: copy.ttsSystemPlaying });
    } catch (err) {
      releaseAudioChannel('tts-preview', claimTokenRef.current);
      setTtsTestStatus({
        ok: false,
        message: err instanceof Error ? err.message : copy.ttsTestFailed,
      });
    } finally {
      setTestingTTS(false);
    }
  };

  return (
    <div className="liquid-glass rounded-[26px] p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--control)] text-[var(--accent)]">
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--ink)]">{t('ttsTitle')}</h2>
          <p className="text-xs text-[var(--muted)]">{t('ttsSubtitle')}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleTestTTS}
          disabled={testingTTS}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)] transition hover:opacity-90 active:scale-95 disabled:opacity-60"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          {testingTTS ? t('ttsTesting') : t('ttsTestVoice')}
        </button>
        {ttsTestStatus && (
          <span className={`text-xs font-semibold ${ttsTestStatus.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
            {ttsTestStatus.message}
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed text-[var(--muted)] border-t border-[var(--line)] pt-3">
        {t('ttsPrivacyNote')}
      </p>
    </div>
  );
};
