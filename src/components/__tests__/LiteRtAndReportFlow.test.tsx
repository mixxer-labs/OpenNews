import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { getAIFeedbackLog, clearAIFeedbackLog } from '../../lib/ai/aiFeedback';
import { setLiteRtLmPluginForTests, type LiteRtLmPlugin } from '../../lib/ai/liteRtLm';
import { LITERT_MODEL_CATALOG } from '../../lib/ai/modelCatalog';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import { ReaderSummaryDialog } from '../reader/ReaderSummaryDialog';
import { SettingsAISection } from '../settings/SettingsAISection';
import type { NewsArticle } from '../../types/news';

function makeMockAndroidPlugin(overrides?: { installed?: boolean; freeStorageBytes?: number }): LiteRtLmPlugin {
  return {
    async getDeviceCapabilities() {
      return {
        supported: true,
        totalRamBytes: 15 * 1024 ** 3,
        freeStorageBytes: overrides?.freeStorageBytes ?? 40 * 1024 ** 3,
        isWifi: true,
        downloading: false,
        models: LITERT_MODEL_CATALOG.map((spec, idx) => ({
          id: spec.id,
          fileName: spec.fileName,
          expectedBytes: spec.expectedBytes,
          license: spec.license,
          sha256: spec.sha256,
          minRamBytes: spec.minRamBytes,
          eligible: true,
          installed: Boolean(overrides?.installed && idx === 0),
          partialBytes: 0,
          recommended: idx === 0,
        })),
      };
    },
    async downloadModel({ modelId }) {
      return { modelId, state: 'installed', bytes: 1024 };
    },
    async pauseDownload() {
      return { paused: true };
    },
    async cancelDownload() {
      return { cancelled: true };
    },
    async deleteModel() {
      return { deleted: true };
    },
    async generate({ modelId }) {
      return { text: '{"bullets":["Fakt"]}', modelId, backend: 'gpu', loadMs: 5, latencyMs: 25 };
    },
    async cancel() {
      return { cancelled: true };
    },
    async unload() {
      return { unloaded: true };
    },
  };
}

describe('LiteRT-LM Model Manager & Play AI Report Flow', () => {
  afterEach(() => {
    setLiteRtLmPluginForTests(null, null);
    clearAIFeedbackLog();
    localStorage.clear();
  });

  it('shows recommended Gemma 4 E2B, Apache-2.0 license, Wi-Fi default, and storage warning on Android', async () => {
    setLiteRtLmPluginForTests(makeMockAndroidPlugin({ freeStorageBytes: 512 * 1024 ** 2 }), 'android');
    render(
      <I18nProvider lang="de">
        <SettingsAISection
          aiConfig={DEFAULT_AI_CONFIG}
          onUpdateAIConfig={vi.fn()}
          onResetAlgorithm={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(await screen.findByTestId('settings-litert-models-card')).toBeInTheDocument();
    expect(screen.getByTestId('litert-wifi-only-toggle')).toBeChecked();
    expect(screen.getByText('Empfohlen')).toBeInTheDocument();
    expect(screen.getAllByText(/Apache-2.0/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/512 MB Reserve/).length).toBeGreaterThanOrEqual(1);
    const downloadBtns = screen.getAllByRole('button', { name: 'Herunterladen' });
    expect(downloadBtns[0]).toBeDisabled();
  });

  it('shows installed badge and delete control when model is installed on Android', async () => {
    setLiteRtLmPluginForTests(makeMockAndroidPlugin({ installed: true }), 'android');
    render(
      <I18nProvider lang="de">
        <SettingsAISection
          aiConfig={DEFAULT_AI_CONFIG}
          onUpdateAIConfig={vi.fn()}
          onResetAlgorithm={vi.fn()}
        />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('litert-model-gemma-4-e2b-it')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Löschen' })).toBeInTheDocument();
  });

  it('opens user-initiated AI report preview with GitHub link and zero automatic network calls', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      throw new Error('Report UI must never send automatic network requests');
    });
    try {
      const article: NewsArticle = {
        id: 'ai-rep-1',
        sourceId: 'tagesschau',
        sourceName: 'Tagesschau',
        sourceShortCode: 'TS',
        sourceColor: '#003366',
        title: 'Testartikel zur Meldung',
        summary: 'Kurzfassung',
        paragraphs: ['Ein erster langer Absatz mit ausreichend Text für die Meldung.'],
        link: 'https://www.tagesschau.de/test',
        category: 'politics',
        publishedAt: '2026-12-29T10:00:00.000Z',
        readingTimeMin: 2,
        keywords: ['test'],
      };

      render(
        <I18nProvider lang="de">
          <ReaderSummaryDialog
            dialogRef={{ current: null }}
            article={article}
            originalParagraphs={article.paragraphs}
            perspectiveArticles={[article]}
            aiConfig={DEFAULT_AI_CONFIG}
            aiLoading={false}
            aiResult={{
              mode: 'ai',
              providerLabel: 'Gemma 4 E2B IT (auf diesem Gerät)',
              bullets: ['Behauptung mit möglichem Fehler'],
              generatedAt: '2026-12-29T10:00:00.000Z',
            }}
            aiError={null}
            hasBYOKKey={false}
            deviceSummary={true}
            style="highlights"
            showSummary={true}
            priorCoverage={[]}
            contextBullets={null}
            contextLoading={false}
            contextError={false}
            loadingFullText={false}
            copy={getReaderCopy('de')}
            onChangeStyle={vi.fn()}
            onRunBYOK={vi.fn()}
            onOpenAISettings={vi.fn()}
            onLoadContext={vi.fn()}
            onOpenArticle={vi.fn()}
            onClose={vi.fn()}
          />
        </I18nProvider>,
      );

      fireEvent.click(screen.getByTestId('ai-report-issue'));
      expect(screen.getByTestId('ai-report-panel')).toBeInTheDocument();
      fireEvent.change(screen.getByTestId('ai-report-category'), { target: { value: 'hallucination' } });
      fireEvent.change(screen.getByTestId('ai-report-note'), { target: { value: 'Zahl stimmt nicht.' } });

      const preview = screen.getByTestId('ai-report-preview').textContent ?? '';
      expect(preview).toContain('hallucination');
      expect(preview).toContain('Zahl stimmt nicht.');
      expect(preview).not.toContain('Ein erster langer Absatz');

      const githubLink = screen.getByTestId('ai-report-github-link');
      expect(githubLink).toHaveAttribute('href', expect.stringContaining('https://github.com/mixxermannipro/OpenNews/issues/new'));
      expect(fetchSpy).not.toHaveBeenCalled();

      fireEvent.click(screen.getByTestId('ai-report-save-local'));
      const saved = getAIFeedbackLog();
      expect(saved.length).toBe(1);
      expect(saved[0].category).toBe('hallucination');
      expect(saved[0].note).toBe('Zahl stimmt nicht.');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
