import { expect, test, type Page } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

const TEST_SOURCES: NewsSource[] = [
  {
    id: 'tagesschau',
    name: 'Tagesschau',
    url: 'https://www.tagesschau.de/xml/rss2/',
    format: 'rss',
    category: 'politics',
    description: 'ARD',
    language: 'de',
    region: 'DE',
    shortCode: 'TS',
    accentColor: '#0f4c81',
    subscribed: true,
  },
  {
    id: 'zdfheute',
    name: 'ZDFheute',
    url: 'https://www.zdf.de/rss/zdf/nachrichten',
    format: 'rss',
    category: 'politics',
    description: 'ZDF',
    language: 'de',
    region: 'DE',
    shortCode: 'ZDF',
    accentColor: '#fa7d19',
    subscribed: true,
  },
  {
    id: 'deutschlandfunk',
    name: 'Deutschlandfunk',
    url: 'https://www.deutschlandfunk.de/nachrichten-100.rss',
    format: 'rss',
    category: 'economy',
    description: 'DLF',
    language: 'de',
    region: 'DE',
    shortCode: 'DLF',
    accentColor: '#1d4ed8',
    subscribed: true,
  },
];

const DISTINCT_HEADLINES: ReadonlyArray<{ title: string; summary: string; category: NewsArticle['category']; keywords: string[] }> = [
  {
    title: 'Bahn baut Fernverkehr auf der Achse Hamburg bis München weiter aus',
    summary: 'Neue Taktverdichtungen starten zum nächsten Fahrplanwechsel.',
    category: 'economy',
    keywords: ['bahn', 'fernverkehr', 'hamburg', 'münchen'],
  },
  {
    title: 'Fraunhofer-Institut stellt langlebige Natrium-Batterie für Speicher vor',
    summary: 'Die Zellen kommen ohne Lithium und Kobalt aus.',
    category: 'technology',
    keywords: ['fraunhofer', 'natrium', 'batterie', 'speicher'],
  },
  {
    title: 'Bundesliga-Clubs einigen sich auf strengere Nachwuchsförderung',
    summary: 'Ab kommender Saison gelten neue Spielzeit-Quoten für Talente.',
    category: 'sport',
    keywords: ['bundesliga', 'nachwuchs', 'clubs', 'talente'],
  },
  {
    title: 'Weltraumteleskop entdeckt erdgroßen Exoplaneten in der Nachbarschaft',
    summary: 'Spektraldaten deuten auf eine stabile Atmosphäre hin.',
    category: 'science',
    keywords: ['weltraumteleskop', 'exoplanet', 'atmosphäre', 'astronomie'],
  },
  {
    title: 'Museumsinsel Berlin eröffnet Sonderausstellung zur Architektur der Moderne',
    summary: 'Gezeigt werden mehr als zweihundert originale Entwurfszeichnungen.',
    category: 'culture',
    keywords: ['museumsinsel', 'berlin', 'ausstellung', 'architektur'],
  },
  {
    title: 'Städteverband fordert schnellere Sanierung maroder Grundschulen',
    summary: 'Kommunen wünschen sich unbürokratische Förderzusagen.',
    category: 'society',
    keywords: ['städteverband', 'sanierung', 'grundschulen', 'kommunen'],
  },
  {
    title: 'EZB-Direktorium erwartet nachlassende Inflation im Euroraum',
    summary: 'Dienstleistungspreise entspannen sich erstmals seit Jahresbeginn.',
    category: 'europe',
    keywords: ['ezb', 'inflation', 'euroraum', 'preise'],
  },
  {
    title: 'Deutscher Buchpreis nominiert sechs Debütromane für die Shortlist',
    summary: 'Die Jury hebt besonders gesellschaftskritische Perspektiven hervor.',
    category: 'culture',
    keywords: ['buchpreis', 'shortlist', 'romane', 'jury'],
  },
];

function buildClusterArticles(nowMs: number = Date.now()): NewsArticle[] {
  return [
    {
      id: 'audit-cluster-1',
      sourceId: 'tagesschau',
      sourceName: 'Tagesschau',
      sourceShortCode: 'TS',
      sourceColor: '#0f4c81',
      title: 'Bundestag beschließt Reformpaket zur digitalen Verwaltung',
      summary: 'Mehrere Fraktionen stimmen für schnellere digitale Verwaltungsverfahren.',
      paragraphs: ['Erster Absatz zum Reformpaket für digitale Verwaltungsverfahren.'],
      link: 'https://example.org/audit/cluster-1',
      category: 'politics',
      publishedAt: new Date(nowMs - 15 * 60_000).toISOString(),
      readingTimeMin: 3,
      keywords: ['bundestag', 'reformpaket', 'verwaltung', 'digital'],
    },
    {
      id: 'audit-cluster-2',
      sourceId: 'zdfheute',
      sourceName: 'ZDFheute',
      sourceShortCode: 'ZDF',
      sourceColor: '#fa7d19',
      title: 'Bundestag beschließt Reformpaket zur digitalen Verwaltung heute',
      summary: 'Auch Länder und Kommunen bereiten die Umsetzung vor.',
      paragraphs: ['Zweiter Bericht derselben Story aus einer weiteren Quelle.'],
      link: 'https://example.org/audit/cluster-2',
      category: 'politics',
      publishedAt: new Date(nowMs - 25 * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: ['bundestag', 'reformpaket', 'verwaltung', 'digital'],
    },
    ...DISTINCT_HEADLINES.map((entry, idx) => ({
      id: `audit-item-${idx}`,
      sourceId: idx % 3 === 0 ? 'tagesschau' : idx % 3 === 1 ? 'zdfheute' : 'deutschlandfunk',
      sourceName: idx % 3 === 0 ? 'Tagesschau' : idx % 3 === 1 ? 'ZDFheute' : 'Deutschlandfunk',
      sourceShortCode: idx % 3 === 0 ? 'TS' : idx % 3 === 1 ? 'ZDF' : 'DLF',
      sourceColor: idx % 3 === 0 ? '#0f4c81' : idx % 3 === 1 ? '#fa7d19' : '#1d4ed8',
      title: entry.title,
      summary: entry.summary,
      paragraphs: [`Absatz zu: ${entry.title}.`],
      link: `https://example.org/audit/item-${idx}`,
      category: entry.category,
      publishedAt: new Date(nowMs - (idx + 3) * 30 * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: entry.keywords,
    })),
  ];
}

async function mockFeedRoute(page: Page, articles: NewsArticle[], onRequest?: () => void) {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route => {
    onRequest?.();
    return route.fulfill({ json: { articles, feedStatuses: [] } });
  });
}

async function openFirstStoryModal(page: Page) {
  const disclosure = page.locator('details.cluster-disclosure').first();
  await expect(disclosure).toBeVisible();
  await disclosure.locator('summary').click();
  const openBtn = disclosure.getByTestId('open-story-detail-button');
  await expect(openBtn).toBeVisible();
  await openBtn.click();
  const modal = page.getByTestId('story-detail-modal');
  await expect(modal).toBeVisible();
  return modal;
}

test('F1: story detail modal shows tabs and restores via #story-<id> deep link', async ({ page }) => {
  await mockFeedRoute(page, buildClusterArticles());
  await page.addInitScript((sources: NewsSource[]) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
  }, TEST_SOURCES);

  await page.goto('/');
  const modal = await openFirstStoryModal(page);
  await expect(modal.getByTestId('story-headlines-list')).toBeVisible();

  await modal.getByTestId('story-tab-timeline').click();
  await expect(modal.getByTestId('story-timeline-list')).toBeVisible();
  await modal.getByTestId('story-tab-headlines').click();
  await expect(modal.getByTestId('story-headlines-list')).toBeVisible();

  const deepLinkHash = await page.evaluate(() => window.location.hash);
  expect(deepLinkHash).toMatch(/^#story-/);

  await page.reload();
  await expect(page.getByTestId('story-detail-modal')).toBeVisible();
});

test('F2: daily edition finishes cleanly without triggering extra feed reloads', async ({ page }) => {
  let feedCalls = 0;
  await mockFeedRoute(page, buildClusterArticles(), () => {
    feedCalls += 1;
  });
  await page.addInitScript((sources: NewsSource[]) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
  }, TEST_SOURCES);

  await page.goto('/');
  const toggleBtn = page.getByTestId('toggle-daily-edition-button');
  await expect(toggleBtn).toBeVisible();
  await toggleBtn.click();

  const panel = page.getByTestId('daily-edition-panel');
  await expect(panel).toBeVisible();
  await panel.getByTestId('edition-minutes-5').click();
  await expect(panel.getByTestId('edition-item')).toHaveCount(8);

  const callsBeforeFinish = feedCalls;
  await panel.getByTestId('edition-finish-button').click();
  await expect(page.getByTestId('edition-completed-state')).toBeVisible();
  await page.waitForTimeout(300);
  expect(feedCalls).toBe(callsBeforeFinish);
});

test('F3: SinceYouLeft banner appears after >8h absence and dismisses cleanly', async ({ page }) => {
  const now = Date.now();
  await mockFeedRoute(page, buildClusterArticles(now));
  await page.addInitScript(({ sources, tenHoursAgo }: { sources: NewsSource[]; tenHoursAgo: number }) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
    localStorage.setItem('opennews_last_visit_at', String(tenHoursAgo));
    localStorage.setItem('opennews_story_seen_v1', JSON.stringify({}));
  }, { sources: TEST_SOURCES, tenHoursAgo: now - 10 * 3_600_000 });

  await page.goto('/');
  const banner = page.getByTestId('since-you-left-banner');
  await expect(banner).toBeVisible();
  await banner.getByTestId('since-you-left-dismiss').click();
  await expect(banner).toBeHidden();
});

test('F4: following a story persists across reload', async ({ page }) => {
  await mockFeedRoute(page, buildClusterArticles());
  await page.addInitScript((sources: NewsSource[]) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
  }, TEST_SOURCES);

  await page.goto('/');
  const modal = await openFirstStoryModal(page);
  const followBtn = modal.getByTestId('story-follow-button');
  await expect(followBtn).toHaveAttribute('aria-pressed', 'false');
  await followBtn.click();
  await expect(followBtn).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  const reopenedModal = page.getByTestId('story-detail-modal');
  await expect(reopenedModal).toBeVisible();
  await expect(reopenedModal.getByTestId('story-follow-button')).toHaveAttribute('aria-pressed', 'true');
});

test('F9: privacy calm mode and notification settings controls work cleanly', async ({ page }) => {
  await mockFeedRoute(page, buildClusterArticles());
  await page.addInitScript((sources: NewsSource[]) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
  }, TEST_SOURCES);

  await page.goto('/');
  await page.getByRole('button', { name: 'Profil' }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: /Daten & Datenschutz/ }).click();

  await expect(page.getByTestId('ranking-weights-section')).toBeVisible();
  const recencySlider = page.getByTestId('ranking-slider-recency');
  await recencySlider.fill('80');
  await expect(recencySlider).toHaveValue('80');

  await expect(page.getByTestId('calm-mode-section')).toBeVisible();
  const calmToggle = page.getByTestId('calm-mode-toggle');
  await expect(calmToggle).toHaveAttribute('aria-checked', 'false');
  await calmToggle.click();
  await expect(calmToggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('calm-mode-keywords')).toBeVisible();

  await page.getByRole('button', { name: /Zurück/ }).first().click();
  await page.getByRole('button', { name: /Benachrichtigungen/ }).first().click();
  await expect(page.getByRole('switch', { name: 'Benachrichtigungen umschalten' })).toBeVisible();
});

test('handles /api/pool 503 failure gracefully and stays readable offline', async ({ page, context }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/pool', route => route.fulfill({ status: 503, body: 'Pool unavailable' }));
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({ json: { articles: buildClusterArticles(), feedStatuses: [] } }),
  );
  await page.addInitScript((sources: NewsSource[]) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
  }, TEST_SOURCES);

  await page.goto('/');
  const leadHeadline = page.getByText('Bundestag beschließt Reformpaket zur digitalen Verwaltung').first();
  await expect(leadHeadline).toBeVisible();
  await page.waitForTimeout(350);

  await page.unroute('**/api/feeds/fetch');
  await page.route('**/api/feeds/fetch', route => route.abort('internetdisconnected'));
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(leadHeadline).toBeVisible();
  await context.setOffline(false);

  expect(pageErrors).toEqual([]);
});

test('migrates 0.4.1 v5 storage and strips legacy plaintext API keys to v7', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  await mockFeedRoute(page, buildClusterArticles());
  await page.addInitScript((sources: NewsSource[]) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_storage_schema', '5');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
    localStorage.setItem('opennews_preferences', JSON.stringify({
      homeTab: 'Für dich',
      compactMode: true,
      language: 'de',
    }));
    localStorage.setItem('opennews_persist_web_keys', 'true');
    localStorage.setItem('opennews_web_secret_ai_api_key', 'legacy-plain-secret');
    localStorage.setItem('opennews_ai_config', JSON.stringify({
      provider: 'openai',
      model: 'gpt-4o-mini',
      apiKey: 'legacy-test-key',
    }));
  }, TEST_SOURCES);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Startseite' })).toBeVisible();

  const migrated = await page.evaluate(() => ({
    schema: localStorage.getItem('opennews_storage_schema'),
    persistFlag: localStorage.getItem('opennews_persist_web_keys'),
    plainSecret: localStorage.getItem('opennews_web_secret_ai_api_key'),
    aiConfig: JSON.parse(localStorage.getItem('opennews_ai_config') || '{}') as { apiKey?: string },
  }));

  expect(migrated.schema).toBe('8');
  expect(migrated.persistFlag).toBeNull();
  expect(migrated.plainSecret).toBeNull();
  expect((migrated.aiConfig as Record<string, unknown>).provider).toBe('device');
  expect('apiKey' in migrated.aiConfig).toBe(false);
  expect(pageErrors).toEqual([]);
});

test('upgrades populated 0.6.0 profile to 0.7.0 without losing user data', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  const savedArticle = {
    id: 'saved-060-1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#0f4c81',
    title: 'Gespeicherter Artikel aus 0.6.0',
    summary: 'Wichtige Analyse bleibt nach dem Update erhalten.',
    paragraphs: ['Wichtige Analyse bleibt nach dem Update erhalten.'],
    link: 'https://example.org/saved-060-1',
    category: 'politics',
    publishedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    readingTimeMin: 3,
    keywords: ['update'],
  };
  const readArticle = {
    ...savedArticle,
    id: 'read-060-1',
    title: 'Gelesener Artikel aus 0.6.0',
    link: 'https://example.org/read-060-1',
  };
  const followedEntry = {
    storyId: 'story-060-1',
    title: 'Gefolgte Story aus 0.6.0',
    followedAt: Date.now() - 2 * 3600_000,
    lastActivityAt: Date.now() - 3600_000,
    lastSeenAt: Date.now() - 3600_000,
    seenUrls: ['https://example.org/story-060-1'],
    keywords: ['bundeswehr', 'reform'],
  };

  await mockFeedRoute(page, buildClusterArticles());
  await page.addInitScript(({ sources, saved, read, followed }) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_storage_schema', '7');
    localStorage.setItem('opennews_sources', JSON.stringify(sources));
    localStorage.setItem('opennews_preferences', JSON.stringify({
      language: 'de',
      preferredFormats: ['text', 'audio', 'video', 'radio'],
      compactMode: true,
      feedDensity: 'compact',
      hideMedia: false,
      hidePaywalled: true,
      autoOfflinePreload: true,
      mutedSourceIds: ['zeit'],
      textScale: 'large',
      motion: 'reduced',
      haptics: false,
      home: 'today',
      retention: '30',
      topics: ['politics', 'science'],
    }));
    localStorage.setItem('opennews_saved_articles', JSON.stringify({ [saved.id]: saved }));
    localStorage.setItem('opennews_read_articles', JSON.stringify([read]));
    localStorage.setItem('opennews_followed_stories_v1', JSON.stringify([followed]));
    localStorage.setItem('opennews_ai_config', JSON.stringify({
      provider: 'device',
      apiKey: '',
      model: 'gemini-nano',
      autoSummarize: false,
      summaryStyle: 'highlights',
    }));
  }, { sources: TEST_SOURCES, saved: savedArticle, read: readArticle, followed: followedEntry });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Startseite' })).toBeVisible();

  const upgraded = await page.evaluate(() => ({
    schema: localStorage.getItem('opennews_storage_schema'),
    sources: JSON.parse(localStorage.getItem('opennews_sources') || '[]') as Array<{ id: string }>,
    prefs: JSON.parse(localStorage.getItem('opennews_preferences') || '{}') as Record<string, unknown>,
    saved: JSON.parse(localStorage.getItem('opennews_saved_articles') || '{}') as Record<string, { title?: string }>,
    read: JSON.parse(localStorage.getItem('opennews_read_articles') || '[]') as Array<{ id: string }>,
    followed: JSON.parse(localStorage.getItem('opennews_followed_stories_v1') || '[]') as Array<{ storyId: string; title?: string }>,
    aiConfig: JSON.parse(localStorage.getItem('opennews_ai_config') || '{}') as { provider?: string },
  }));

  expect(upgraded.schema).toBe('8');
  expect(upgraded.sources.map(s => s.id)).toEqual(TEST_SOURCES.map(s => s.id));
  expect(upgraded.prefs.compactMode).toBe(true);
  expect(upgraded.prefs.hidePaywalled).toBe(true);
  expect(upgraded.prefs.autoOfflinePreload).toBe(true);
  expect(upgraded.prefs.textScale).toBe('large');
  expect(upgraded.prefs.motion).toBe('reduced');
  expect(upgraded.prefs.retention).toBe('30');
  expect(upgraded.prefs.mutedSourceIds).toEqual(['zeit']);
  expect(upgraded.prefs.topics).toEqual(['politics', 'science']);
  expect(upgraded.saved['saved-060-1']?.title).toBe('Gespeicherter Artikel aus 0.6.0');
  expect(upgraded.read[0]?.id).toBe('read-060-1');
  expect(upgraded.followed[0]?.storyId).toBe('story-060-1');
  expect(upgraded.aiConfig.provider).toBe('device');
  expect(pageErrors).toEqual([]);
});
