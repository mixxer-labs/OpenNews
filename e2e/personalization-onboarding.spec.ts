import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const articles: NewsArticle[] = feeds.slice(0, 3).map((source, index) => ({
      id: `fixture-${source.id}-${index}`,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: `Aktuelle Meldung von ${source.name}`,
      summary: `Lokaler Testbeitrag aus ${source.region ?? source.language.toUpperCase()}.`,
      paragraphs: [`Lokaler Testbeitrag aus ${source.region ?? source.language.toUpperCase()}.`],
      link: `https://example.org/news/${source.id}`,
      category: source.category,
      publishedAt: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: [source.id],
    }));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });
});

test('onboarding tailors starter sources and formats to chosen country and language and stays editable', async ({ page }) => {
  await page.goto('/');

  // Step 0: Select Austria (AT) and keep German
  await page.locator('[data-region-code="AT"]').click();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();

  // Step 1: Turn off Video format so video channels are not auto-subscribed
  const videoBtn = page.locator('[data-format-option="video"]');
  await expect(videoBtn).toHaveAttribute('aria-pressed', 'true');
  await videoBtn.click();
  await expect(videoBtn).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();

  // Step 2: Finish onboarding
  await page.getByRole('button', { name: 'Nachrichten öffnen', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Startseite Nachrichten' })).toBeVisible();

  // Verify persisted region, formats, and Austrian starter sources without video feeds
  const state = await page.evaluate(() => ({
    prefs: JSON.parse(localStorage.getItem('opennews_preferences') || '{}'),
    sources: JSON.parse(localStorage.getItem('opennews_sources') || '[]') as NewsSource[],
  }));
  expect(state.prefs.region).toBe('AT');
  expect(state.prefs.contentLanguages).toContain('de');
  expect(state.prefs.preferredFormats).not.toContain('video');

  const subscribed = state.sources.filter(s => s.subscribed);
  expect(subscribed.length).toBeGreaterThanOrEqual(4);
  expect(subscribed.some(s => s.region === 'AT')).toBe(true);
  expect(subscribed.every(s => !(s.tags ?? []).includes('video') && !(s.tags ?? []).includes('youtube'))).toBe(true);

  // Verify user can change region/formats later in Profile -> Einstellungen -> Inhalte & Sprache
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: /Inhalte & Sprache/ }).click();
  const swissBtn = page.getByRole('button', { name: /Schweiz/ });
  await expect(swissBtn).toBeVisible();
  await swissBtn.click();
  await expect(swissBtn).toHaveAttribute('aria-pressed', 'true');
});

test('shows matching country stations first and collapses other countries into "Mehr aus anderen Ländern"', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_preferences', JSON.stringify({
      region: 'DE',
      contentLanguages: ['de'],
      preferredFormats: ['text', 'audio', 'video', 'radio'],
      language: 'de',
    }));
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Video & Audio' }).click();
  await page.getByRole('button', { name: /^Radio/ }).click();

  // German primary station is directly visible
  await expect(page.locator('[data-radio-id="dlf"]')).toBeVisible();

  // Other countries are collapsed inside "Mehr aus anderen Ländern"
  const otherCountries = page.getByTestId('more-other-countries');
  await expect(otherCountries).toBeVisible();
  await expect(otherCountries).not.toHaveAttribute('open', '');

  // Expanding reveals non-German international stations
  await otherCountries.locator('summary').click();
  await expect(otherCountries).toHaveAttribute('open', '');
  await expect(otherCountries.locator('[data-radio-id="bbc-world-service"], [data-radio-id="france-inter"]').first()).toBeVisible();
});

test('suggests long-unopened sources for unsubscribing without auto-removing them and supports keep or unsubscribe', async ({ page }) => {
  const thirtyFiveDaysAgo = Date.now() - 35 * 24 * 60 * 60 * 1000;
  await page.addInitScript((oldTs: number) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_preferences', JSON.stringify({
      region: 'DE',
      contentLanguages: ['de'],
      preferredFormats: ['text', 'audio', 'radio'],
      language: 'de',
    }));
    localStorage.setItem('opennews_profile', JSON.stringify({
      topicWeights: {},
      sourceWeights: {},
      keywordWeights: {},
      formatWeights: {},
      regionWeights: {},
      sourceLastOpenedAt: {
        tagesschau: oldTs,
        zdfheute: oldTs,
      },
      sourceFirstSeenAt: {
        tagesschau: oldTs,
        zdfheute: oldTs,
      },
      dismissedUnsubscribeIds: [],
      likedIds: [],
      dislikedIds: [],
      bookmarkedIds: [],
      readIds: [],
      readingSecondsByTopic: {},
      readingSecondsBySource: {},
      totalReadingSeconds: 0,
      weightsUpdatedAt: Date.now(),
    }));
  }, thirtyFiveDaysAgo);

  await page.goto('/');
  // Ensure tagesschau & zdfheute are subscribed via starter pack
  await page.getByRole('button', { name: /^DACH Kompakt/ }).click();

  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: /^Quellen \d+$/ }).click();

  const staleCard = page.getByTestId('stale-sources-card');
  await expect(staleCard).toBeVisible();

  // Both sources must still be subscribed (never auto-unsubscribed)
  const tagesschauRow = staleCard.locator('[data-stale-source-id="tagesschau"]');
  const zdfRow = staleCard.locator('[data-stale-source-id="zdfheute"]');
  await expect(tagesschauRow).toBeVisible();
  await expect(zdfRow).toBeVisible();

  // Click "Behalten" on Tagesschau: hides suggestion, keeps source subscribed
  await tagesschauRow.getByRole('button', { name: 'Behalten', exact: true }).click();
  await expect(tagesschauRow).toBeHidden();
  await expect(page.getByRole('button', { name: 'Tagesschau: Aktiv' })).toBeVisible();

  // Click "Abbestellen" on ZDFheute: unsubscribes source and removes suggestion
  await zdfRow.getByRole('button', { name: 'Abbestellen', exact: true }).click();
  await expect(zdfRow).toBeHidden();
  await expect(page.getByRole('button', { name: 'ZDFheute: Auswählen' }).first()).toBeVisible();
});

test('fresh install shows >=5 stories from >=3 sources within 3s and supports why-info disclosure', async ({ page }) => {
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const topics = ['Wahl in Europa', 'Zinsentscheid', 'Klimastudie', 'KI-Regeln', 'Bahnnetz', 'Energiepreis'];
    const articles: NewsArticle[] = feeds.slice(0, 6).map((source, index) => ({
      id: `fast-${source.id}-${index}`,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: `Top-Meldung ${index + 1} (${topics[index % topics.length]}) von ${source.name}`,
      summary: `Eigenständige Testmeldung ${index + 1} zu ${topics[index % topics.length]} aus ${source.name}.`,
      paragraphs: [`Eigenständige Testmeldung ${index + 1} zu ${topics[index % topics.length]} aus ${source.name}.`],
      link: `https://example.org/fast/${source.id}/${index}`,
      category: source.category,
      publishedAt: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: [source.id, topics[index % topics.length]],
    }));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });

  const startedAt = Date.now();
  await page.goto('/');
  await page.getByTestId('onboarding-instant-start').click();

  const cards = page.locator('article.article-card');
  await expect(cards.first()).toBeVisible({ timeout: 3000 });
  const elapsedMs = Date.now() - startedAt;
  expect(elapsedMs).toBeLessThanOrEqual(3000);

  // Count all rendered story items (lead card + focus rows + stream cards)
  const storyHeadings = page.locator('h2, h3').filter({ hasText: /^Top-Meldung / });
  await expect(storyHeadings.nth(4)).toBeVisible({ timeout: 3000 });
  const storyStats = await storyHeadings.evaluateAll(els => {
    const sources = new Set<string>();
    for (const el of els) {
      const m = el.textContent?.match(/ von (.+)$/);
      if (m) sources.add(m[1].trim());
    }
    return { total: els.length, sources: sources.size };
  });
  expect(storyStats.total).toBeGreaterThanOrEqual(5);
  expect(storyStats.sources).toBeGreaterThanOrEqual(3);

  // "Warum sehe ich das?" disclosure on story card
  const whyBtn = cards.first().getByTestId('card-why-button');
  await whyBtn.click();
  await expect(cards.first().getByTestId('card-why-panel')).toBeVisible();
});

test('3-step onboarding has edition size, AI privacy default, keyboard access, and no axe violations', async ({ page }) => {
  await page.goto('/');

  const axe0 = await new AxeBuilder({ page }).analyze();
  expect(axe0.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(page.locator('[data-edition-size="short"]')).toBeVisible();
  await page.locator('[data-edition-size="detailed"]').click();
  await expect(page.locator('[data-edition-size="detailed"]')).toHaveAttribute('aria-pressed', 'true');
  // Let CSS selection/spring color transitions settle before axe measures contrast
  await page.waitForTimeout(450);

  const axe1 = await new AxeBuilder({ page }).analyze();
  expect(axe1.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(page.getByTestId('onboarding-ai-step')).toBeVisible();
  await expect(page.locator('[data-ai-mode="auto-private"]')).toHaveAttribute('aria-pressed', 'true');

  const axe2 = await new AxeBuilder({ page }).analyze();
  expect(axe2.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

  // Complete via keyboard Enter on final button
  const finishBtn = page.getByRole('button', { name: 'Nachrichten öffnen', exact: true });
  await finishBtn.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Startseite Nachrichten' })).toBeVisible();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('opennews_preferences') || '{}'));
  expect(saved.editionSize).toBe('detailed');
  expect(saved.aiMode).toBe('auto-private');
});
