import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly } from './helpers';

test('the public brand mark stays available offline after the service worker takes control', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  try {
    // Bypass the browser HTTP cache: the service worker must provide the actual brand asset.
    const asset = await page.evaluate(async () => {
      const response = await fetch('/brand/poti-mark.svg', { cache: 'no-store' });
      return { status: response.status, type: response.headers.get('content-type'), body: await response.text() };
    });
    expect(asset.status).toBe(200);
    expect(asset.type).toContain('image/svg+xml');
    expect(asset.body).toContain('<svg');
  } finally {
    await context.setOffline(false);
  }
});
