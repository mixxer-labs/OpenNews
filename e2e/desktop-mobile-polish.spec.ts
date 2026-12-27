import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const articles: NewsArticle[] = feeds.slice(0, 4).map((source, i) => ({
      id: `polish-${source.id}-${i}`,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: `Meldung ${i + 1}: Thema aus ${source.name}`,
      summary: `Kurzer Auszug ${i + 1} für Tastatur- und Ansichtsprüfung.`,
      paragraphs: [`Kurzer Auszug ${i + 1} für Tastatur- und Ansichtsprüfung.`],
      link: `https://example.org/polish/${source.id}/${i}`,
      category: source.category,
      publishedAt: new Date(Date.now() - (i + 1) * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: [source.id],
    }));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });
});

test('desktop 1440px supports Ctrl+K command palette, j/o keyboard shortcuts, and passes axe', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await expect(page.locator('article.article-card').first()).toBeVisible();

  // Command palette opens on Ctrl+K and navigates to Transparency Center / Privacy
  await page.keyboard.press('Control+k');
  await expect(page.getByTestId('command-palette')).toBeVisible();
  await page.locator('[data-command-id="privacy"]').click();
  await expect(page.getByTestId('transparency-center')).toBeVisible();

  // Return home via Command Palette
  await page.keyboard.press('Control+k');
  await page.locator('[data-command-id="home"]').click();
  await expect(page.getByRole('region', { name: 'Startseite Nachrichten' })).toBeVisible();

  // Navigate with j and open with o
  await page.keyboard.press('j');
  await page.keyboard.press('o');
  await expect(page.getByRole('dialog').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});

test('Pixel 7 mobile viewport (412x915) has no horizontal overflow and no critical axe violations', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await expect(page.locator('article.article-card').first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});
