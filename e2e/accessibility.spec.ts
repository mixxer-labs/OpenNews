import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Automated accessibility checks (axe) for the main mobile surfaces.
 * These complement — never replace — the manual screen-reader checklist in
 * docs/design/accessibility-checklist.md.
 */

async function enterApp(page: Page, options?: { desktop?: boolean }) {
  await page.route('https://**/*', route => route.abort());
  const now = Date.now();
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({
      json: {
        articles: [
          {
            id: 'a11y-cluster-1',
            sourceId: 'tagesschau',
            sourceName: 'Tagesschau',
            sourceShortCode: 'TS',
            sourceColor: '#0f4c81',
            title: 'Bundestag beschließt Reformpaket zur digitalen Verwaltung',
            summary: 'Einigkeit im Parlament über schnellere Online-Verfahren für Bürgerinnen und Bürger.',
            paragraphs: ['Erster Absatz des Testartikels mit ausreichend Text für den Reader.'],
            link: 'https://example.org/a11y/cluster-1',
            category: 'politics',
            publishedAt: new Date(now - 60_000).toISOString(),
            readingTimeMin: 3,
            keywords: ['bundestag', 'reformpaket', 'verwaltung', 'digital'],
          },
          {
            id: 'a11y-cluster-2',
            sourceId: 'zdfheute',
            sourceName: 'ZDFheute',
            sourceShortCode: 'ZDF',
            sourceColor: '#fa7d19',
            title: 'Bundestag beschließt Reformpaket zur digitalen Verwaltung heute',
            summary: 'Auch der Bundesrat soll dem Vorhaben laut Fraktionen zeitnah zustimmen.',
            paragraphs: ['Zweiter Bericht derselben Story aus einer zweiten Quelle.'],
            link: 'https://example.org/a11y/cluster-2',
            category: 'politics',
            publishedAt: new Date(now - 120_000).toISOString(),
            readingTimeMin: 2,
            keywords: ['bundestag', 'reformpaket', 'verwaltung', 'digital'],
          },
          ...Array.from({ length: 6 }, (_, idx) => ({
            id: `a11y-art-${idx}`,
            sourceId: 'tagesschau',
            sourceName: 'Tagesschau',
            sourceShortCode: 'TS',
            sourceColor: '#0f4c81',
            title: `Meldung ${idx + 1}: Barrierefreiheit auf schmalem Bildschirm prüfen`,
            summary: 'Kurze Zusammenfassung für den Accessibility-Test.',
            paragraphs: ['Erster Absatz des Testartikels mit ausreichend Text für den Reader.'],
            link: `https://example.org/a11y/${idx}`,
            category: 'politics',
            publishedAt: new Date(now - (idx + 3) * 60_000).toISOString(),
            readingTimeMin: 2,
            keywords: ['test', `item-${idx}`],
          })),
        ],
        feedStatuses: [],
      },
    }),
  );

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  if (options?.desktop) {
    await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  } else {
    await expect(page.getByRole('navigation', { name: 'Mobile Navigation' })).toBeVisible();
  }
}

async function enterMobileApp(page: Page) {
  await enterApp(page);
}

async function expectNoAxeViolations(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations()
        .filter(a => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map(a => a.finished.catch(() => {})),
    ),
  );
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const summary = results.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.target.join(' ')} — ${n.failureSummary?.split('\n')[0] ?? v.help}`));
  expect(summary, summary.join('\n')).toEqual([]);
}

async function openStoryDetailModal(page: Page) {
  const disclosure = page.locator('details.cluster-disclosure').first();
  await expect(disclosure).toBeVisible();
  await disclosure.locator('summary').click();
  const openBtn = disclosure.getByTestId('open-story-detail-button');
  await expect(openBtn).toBeVisible();
  await openBtn.click();
  const modal = page.getByTestId('story-detail-modal');
  await expect(modal).toBeVisible();
  return { modal, openBtn };
}

test.describe('mobile accessibility (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Heute (home) has no axe violations and logical heading order', async ({ page }) => {
    await enterMobileApp(page);
    await expectNoAxeViolations(page);

    const headings = await page.evaluate(() => {
      const els = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(el => {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
      });
      return els.map(el => Number(el.tagName.slice(1)));
    });
    expect(headings.length, 'expected visible headings').toBeGreaterThanOrEqual(2);
    expect(headings[0], `expected h1 first, got ${headings.join('>')}`).toBe(1);
    for (let i = 1; i < headings.length; i += 1) {
      expect(
        headings[i] - headings[i - 1],
        `heading level skipped in ${headings.join('>')}`,
      ).toBeLessThanOrEqual(1);
    }
  });

  test('StoryDetailModal has no axe violations and restores focus on Escape', async ({ page }) => {
    await enterMobileApp(page);
    const { modal, openBtn } = await openStoryDetailModal(page);
    await expectNoAxeViolations(page);

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(openBtn).toBeFocused();
  });

  test('reader, media and settings have no axe violations', async ({ page }) => {
    await enterMobileApp(page);

    // Reader
    await page.getByText(/Meldung 1:/).first().click();
    const reader = page.getByRole('dialog', { name: /Artikel lesen/ });
    await expect(reader).toBeVisible();
    await expectNoAxeViolations(page);
    await reader.getByRole('button', { name: 'Zurück', exact: true }).first().click();
    await expect(reader).toBeHidden();

    // Medien (dock button's full accessible name is "Video & Audio")
    await page.getByRole('button', { name: 'Video & Audio' }).click();
    await expect(page.getByRole('heading', { name: 'Video & Audio' })).toBeVisible();
    // Let entry animations settle so axe does not measure a mid-transition
    // (reduced-opacity) element and report a false color-contrast violation.
    await page.waitForTimeout(600);
    await expectNoAxeViolations(page);

    // Einstellungen (via Profil)
    await page.getByRole('button', { name: 'Profil' }).click();
    await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Einstellungen' }).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('200% font scale and reduced motion', () => {
  test('mobile home at 200% root font size has no horizontal overflow and no axe violations', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterApp(page);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.waitForTimeout(150);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow ${overflow}px at 390px with 200% font size`).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });

  test('desktop home at 200% root font size has no horizontal overflow and no axe violations', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await enterApp(page, { desktop: true });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.waitForTimeout(150);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow ${overflow}px at 1280px with 200% font size`).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);
  });

  test('prefers-reduced-motion disables animations on Home and StoryDetailModal with no axe violations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await enterApp(page);

    const durations = await page.evaluate(() => {
      const parseMs = (val: string) => {
        const trimmed = val.trim();
        if (trimmed.endsWith('ms')) return Number.parseFloat(trimmed);
        if (trimmed.endsWith('s')) return Number.parseFloat(trimmed) * 1000;
        return 0;
      };
      const el = document.querySelector('main') ?? document.body;
      const style = window.getComputedStyle(el);
      return {
        animation: parseMs(style.animationDuration),
        transition: parseMs(style.transitionDuration),
      };
    });
    expect(durations.animation).toBeLessThanOrEqual(1);
    expect(durations.transition).toBeLessThanOrEqual(1);
    await expectNoAxeViolations(page);

    const { modal } = await openStoryDetailModal(page);
    await expect(modal).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('narrow + dark + large text', () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, colorScheme: 'dark' });

  test('home at 320px in dark mode with large text has no axe violations and no horizontal overflow', async ({ page }) => {
    await enterMobileApp(page);

    // Turn on the app's large-text scale and reload so the root size applies.
    await page.evaluate(() => {
      try {
        const raw = window.localStorage.getItem('opennews_preferences');
        const prefs = raw ? JSON.parse(raw) : {};
        window.localStorage.setItem('opennews_preferences', JSON.stringify({ ...prefs, textScale: 'large' }));
      } catch {
        document.documentElement.setAttribute('data-scale', 'large');
      }
    });
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Mobile Navigation' })).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow ${overflow}px at 320px with large text`).toBeLessThanOrEqual(1);

    await expectNoAxeViolations(page);
  });
});

test.describe('desktop accessibility (1440x900)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('home, story comparison, reader, and saved view have no axe violations', async ({ page }) => {
    await enterApp(page, { desktop: true });
    await expectNoAxeViolations(page);

    // Story comparison modal
    const { modal } = await openStoryDetailModal(page);
    await expectNoAxeViolations(page);
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Open reader, bookmark, verify no violations, then close
    await page.getByText(/Meldung 1:/).first().click();
    const reader = page.getByRole('dialog', { name: /Artikel lesen/ });
    await expect(reader).toBeVisible();
    await expectNoAxeViolations(page);
    await reader.getByRole('button', { name: 'Artikel speichern' }).click();
    await expect(reader.getByRole('button', { name: 'Lesezeichen entfernen' })).toBeVisible();
    await reader.getByRole('button', { name: 'Zurück', exact: true }).first().click();
    await expect(reader).toBeHidden();

    // Saved view with bookmarked article
    await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Gespeichert/ }).click();
    await expect(page.getByText(/Meldung 1:/).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
