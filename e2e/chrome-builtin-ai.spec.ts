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
