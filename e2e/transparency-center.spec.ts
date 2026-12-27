import { expect, test } from '@playwright/test';

test('transparency center displays transfer log, exports JSON, clears log, and resets consents/keys', async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({ json: { articles: [], feedStatuses: [] } }),
  );

  await page.addInitScript(() => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_transparency_log', JSON.stringify([
      {
        at: Date.now(),
        category: 'ai',
        recipient: 'Google Gemini',
        path: 'direct',
      },
    ]));
    localStorage.setItem('opennews_ai_consent_v1', JSON.stringify({
      google: {
        providerId: 'google',
        grantedAt: new Date().toISOString(),
        scope: 'summarize-and-qa',
        path: 'direct',
        maxChars: 6000,
      },
    }));
    sessionStorage.setItem('opennews_web_secret_ai_api_key', 'sk-test-to-remove');
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'Daten & Datenschutz', exact: true }).click();

  await expect(page.getByTestId('transparency-center')).toBeVisible();
  await expect(page.getByTestId('transparency-log-list')).toContainText('Google Gemini');
  await expect(page.getByTestId('revoke-consent-google')).toBeVisible();

  // Trigger JSON export download
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('transparency-log-export').click(),
  ]);
  expect(download.suggestedFilename()).toContain('opennews-transparency-log');

  // Clear transfer log
  await page.getByTestId('transparency-log-clear').click();
  await expect(page.getByTestId('transparency-log-empty')).toBeVisible();

  // Full reset removes consent & keys
  await page.getByTestId('transparency-full-reset').click();
  await expect(page.getByTestId('transparency-center-status')).toBeVisible();
  await expect(page.getByTestId('transparency-consents-empty')).toBeVisible();

  const remaining = await page.evaluate(() => ({
    consents: localStorage.getItem('opennews_ai_consent_v1'),
    log: localStorage.getItem('opennews_transparency_log'),
    key: sessionStorage.getItem('opennews_web_secret_ai_api_key'),
  }));
  expect(remaining.consents).toBeNull();
  expect(remaining.log).toBeNull();
  expect(remaining.key).toBeNull();
});
