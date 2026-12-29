import { expect, test } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const source = feeds[0];
    const articles: NewsArticle[] = [{
      id: 'ai-test-article-1',
      sourceId: source?.id ?? 'tagesschau',
      sourceName: source?.name ?? 'Tagesschau',
      sourceShortCode: source?.shortCode ?? 'TS',
      sourceColor: source?.accentColor ?? '#0055aa',
      title: 'Energiepreis sinkt im Winter deutlich',
      summary: 'Der Großhandelspreis für Strom ist im vierten Quartal spürbar gefallen.',
      paragraphs: [
        'Der Großhandelspreis für Strom ist im vierten Quartal spürbar gefallen, teilte der Verband am Montag in Berlin mit. Grund sind milde Temperaturen und volle Speicher in ganz Mitteleuropa.',
        'Auch für Haushalte kündigten mehrere Stadtwerke zum Frühjahr sinkende Tarife an. Verbraucherschützer raten dennoch zum genauen Preisvergleich vor einem Vertragswechsel.',
        'Parallel wuchs der Anteil erneuerbarer Energien an der Stromerzeugung auf einen neuen Höchstwert für diesen Monat. Besonders Windkraftanlagen im Norden lieferten kontinuierlich Energie.',
      ],
      link: 'https://example.org/energiepreis-1',
      category: 'economy',
      publishedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      readingTimeMin: 3,
      keywords: ['energie', 'strompreis'],
    }];
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });
});

test('custom endpoint wizard discovers Ollama models, enforces consent card, and tests connection', async ({ page }) => {
  await page.route('http://localhost:11434/v1/models', route =>
    route.fulfill({
      json: {
        data: [
          { id: 'qwen2.5:7b' },
          { id: 'llama3.3:70b' },
        ],
      },
    }),
  );
  await page.route('http://localhost:11434/v1/chat/completions', route =>
    route.fulfill({
      json: {
        choices: [{ message: { content: 'OK' } }],
      },
    }),
  );

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'KI (optional)', exact: true }).click();

  await page.getByRole('button', { name: /KI-Anbieter verbinden/i }).click();
  await page.locator('#ai-provider').selectOption('custom');
  await page.locator('[data-endpoint-preset="ollama"]').click();
  await expect(page.getByTestId('ai-custom-endpoint')).toHaveValue('http://localhost:11434/v1/chat/completions');

  await page.getByTestId('ai-load-models').click();
  await expect(page.getByRole('button', { name: /llama3\.3:70b/ })).toBeVisible();

  await page.getByTestId('ai-consent-grant').click();
  await expect(page.getByTestId('ai-consent-revoke')).toBeVisible();

  await page.getByRole('button', { name: 'KI-Verbindung testen', exact: true }).click();
  await expect(page.getByTestId('ai-test-status')).toContainText('OK');
  await expect(page.getByTestId('ai-test-status')).toContainText('direkt');
});

test('reader falls back cleanly when Chrome Built-in AI APIs are unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    delete (globalThis as { Summarizer?: unknown }).Summarizer;
    delete (globalThis as { Translator?: unknown }).Translator;
    delete (globalThis as { LanguageDetector?: unknown }).LanguageDetector;
    delete (globalThis as { LanguageModel?: unknown }).LanguageModel;
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await page.getByRole('button', { name: /Energiepreis sinkt im Winter deutlich/ }).first().click();
  await page.getByRole('button', { name: 'Zusammenfassung', exact: true }).click();
  await expect(page.locator('#reader-summary')).toBeVisible();
  await expect(page.locator('#reader-summary')).toContainText('Strom');
});

test('reader uses mocked Chrome Built-in AI Summarizer streaming with zero proxy calls', async ({ page }) => {
  let proxyCalls = 0;
  await page.route('**/api/ai/proxy', route => {
    proxyCalls += 1;
    return route.abort();
  });

  await page.addInitScript(() => {
    localStorage.setItem('opennews_ai_config', JSON.stringify({
      provider: 'device',
      apiKey: '',
      model: 'gemini-nano',
      autoSummarize: false,
      summaryStyle: 'highlights',
    }));
    const g = globalThis as Record<string, unknown>;
    g.Summarizer = {
      availability: async () => 'available',
      create: async () => ({
        summarize: async () => '{"bullets":["Der Großhandelspreis für Strom ist im vierten Quartal spürbar gefallen."]}',
        async *summarizeStreaming() {
          yield '{"bullets":["Der Großhandelspreis für Strom ';
          yield 'ist im vierten Quartal spürbar gefallen."]}';
        },
        destroy: () => {},
      }),
    };
    g.LanguageModel = undefined;
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await page.getByRole('button', { name: /Energiepreis sinkt im Winter deutlich/ }).first().click();
  await page.getByRole('button', { name: 'Zusammenfassung', exact: true }).click();
  await expect(page.locator('#reader-summary')).toBeVisible();
  // Trigger on-device summary button
  await page.locator('#reader-summary').getByRole('button', { name: /Gerät|KI/i }).first().click();
  await expect(page.getByTestId('summary-ai-provenance')).toContainText('KI-erstellt');
  await expect(page.locator('#reader-summary')).toContainText('Großhandelspreis für Strom');
  expect(proxyCalls).toBe(0);
});

test('downloadable Chrome Built-in AI model never auto-downloads on page load', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __chromeAiCreateCalls: number }).__chromeAiCreateCalls = 0;
    const g = globalThis as Record<string, unknown>;
    g.Summarizer = {
      availability: async () => 'downloadable',
      create: async () => {
        (window as unknown as { __chromeAiCreateCalls: number }).__chromeAiCreateCalls += 1;
        return { summarize: async () => 'never', destroy: () => {} };
      },
    };
    g.LanguageModel = undefined;
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await expect(page.locator('article.article-card').first()).toBeVisible();
  const createCalls = await page.evaluate(
    () => (window as unknown as { __chromeAiCreateCalls: number }).__chromeAiCreateCalls,
  );
  expect(createCalls).toBe(0);
});
