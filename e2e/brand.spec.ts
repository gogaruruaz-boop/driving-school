import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly } from './helpers';

test('the selected wordmark and active PWA icon stay available offline', async ({ page, context, baseURL, request }) => {
  // Browsers also request the conventional root favicon directly.
  const favicon = await request.get('/favicon.ico');
  expect(favicon.status()).toBe(200);
  expect(favicon.headers()['content-type']).toMatch(/image\/(?:x-icon|vnd\.microsoft\.icon)/);
  expect((await favicon.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
  const searchIcon = await request.get('/icons/favicon-96.png');
  expect(searchIcon.status()).toBe(200);
  expect(searchIcon.headers()['content-type']).toContain('image/png');
  const searchIconBytes = await searchIcon.body();
  expect(searchIconBytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(searchIconBytes.readUInt32BE(16)).toBe(96);
  expect(searchIconBytes.readUInt32BE(20)).toBe(96);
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
      const response = await fetch('/brand-v2/poti-logo.svg', { cache: 'no-store' });
      return { status: response.status, type: response.headers.get('content-type'), body: await response.text() };
    });
    expect(wordmark.status).toBe(200);
    expect(wordmark.type).toContain('image/svg+xml');
    expect(wordmark.body).toContain('<svg');
  } finally {
    await context.setOffline(false);
  }
});
