import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly } from './helpers';

test('the selected wordmark and active PWA icon stay available offline', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  try {
    // Bypass the browser HTTP cache: the service worker must provide the active PWA icon.
    const asset = await page.evaluate(async () => {
      const response = await fetch('/icons/icon-192.png', { cache: 'no-store' });
      const image = await createImageBitmap(await response.blob());
      const result = { status: response.status, type: response.headers.get('content-type'), width: image.width, height: image.height };
      image.close();
      return result;
    });
    expect(asset.status).toBe(200);
    expect(asset.type).toContain('image/png');
    expect(asset.width).toBe(192);
    expect(asset.height).toBe(192);
    const wordmark = await page.evaluate(async () => {
      const response = await fetch('/brand-v2/poti-wordmark.svg', { cache: 'no-store' });
      return { status: response.status, type: response.headers.get('content-type'), body: await response.text() };
    });
    expect(wordmark.status).toBe(200);
    expect(wordmark.type).toContain('image/svg+xml');
    expect(wordmark.body).toContain('<svg');
  } finally {
    await context.setOffline(false);
  }
});
