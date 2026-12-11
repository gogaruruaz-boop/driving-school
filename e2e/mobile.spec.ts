import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, hasNoHorizontalScroll, login, msg, prepareHomeScreenshot } from './helpers';

test('public pages fit the phone screen and the home offers a simple lesson choice', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const url of ['/ka', '/ka/vehicles', '/ka/pricing', '/ka/booking', '/ka/contacts', '/ka/faq']) {
    await page.goto(url);
    expect(await hasNoHorizontalScroll(page), url).toBe(true);
  }
  await page.goto('/ka');
  await expect(page.getByRole('region', { name: msg('ka', 'chooser.title'), exact: true })).toBeVisible();
});

test('home prices and lesson names fit small phones', async ({ page, context, baseURL }, testInfo) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/ka');
    await page.evaluate(async () => { await document.fonts.ready; });
    expect(await hasNoHorizontalScroll(page), `home at ${width}px`).toBe(true);
    // The main action remains reachable on the first screen at common phone widths.
    await expect(page.locator('#start').getByRole('link', { name: msg('ka', 'home.refresh.whatsapp'), exact: true })).toBeInViewport({ ratio: 1 });

    const priceSummary = page.locator('[data-home-prices]');
    await expect(priceSummary).toBeVisible();
    const prices = priceSummary.getByText(/\d[\d\s.,]*\s*₾/);
    expect(await prices.count(), `home prices at ${width}px`).toBeGreaterThanOrEqual(2);
    const lessons = page.locator('#lessons');
    await expect(lessons.getByRole('heading', { name: msg('ka', 'home.refresh.lessonsTitle'), exact: true })).toBeVisible();
    const names = lessons.getByRole('heading', { level: 3 });
    expect(await names.count(), `lesson names at ${width}px`).toBeGreaterThanOrEqual(2);
    for (const item of [...await prices.all(), ...await names.all()]) {
      await expect(item).toBeVisible();
      const bounds = await item.boundingBox();
      const label = `${width}px: ${await item.innerText()}`;
      expect(bounds, label).not.toBeNull();
      expect(bounds!.x, `${label} left edge`).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width, `${label} right edge`).toBeLessThanOrEqual(width);
    }

    if (width === 390 && process.env.CI && !process.env.E2E_BASE_URL) {
      await prepareHomeScreenshot(page);
      await page.screenshot({ path: testInfo.outputPath('home-mobile-first-screen-390.png'), animations: 'disabled' });
      await page.screenshot({ path: testInfo.outputPath('home-mobile-390.png'), fullPage: true, animations: 'disabled' });
    }
  }
});

test('mobile menu provides public lessons without a student account entry', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka');
  await page.getByRole('button', { name: msg('ka', 'common.menu'), exact: true }).click();
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: msg('ka', 'nav.lessons'), exact: true })).toBeVisible();
  await expect(page.locator('a[href^="/ka/account"], a[href^="/ka/register"], a[href^="/ka/login"]')).toHaveCount(0);
  await menu.getByRole('button', { name: msg('ka', 'common.close'), exact: true }).click();
  await expect(page.locator('footer a[href$="/admin"]')).toBeVisible();
});

test('individual lesson prices fit phone widths without sideways scrolling', async ({ page, context, baseURL }, testInfo) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/ka/pricing');
    const individualPrices = page.locator('section').filter({
      has: page.getByRole('heading', { name: msg('ka', 'pricing.individualTitle'), exact: true }),
    });
    await expect(individualPrices).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });

    // CSS-visible amounts include an off-screen table cell, so the old overflowing table fails below.
    // Read the bounds before screenshots or any action that could scroll a price into view.
    const prices = individualPrices.getByText(/^\d[\d\s.,]*\s*₾$/).filter({ visible: true });
    const count = await prices.count();
    expect(count, `individual prices at ${width}px`).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const price = prices.nth(i);
      const label = `${width}px: ${await price.innerText()}`;
      const bounds = await price.boundingBox();
      expect(bounds, label).not.toBeNull();
      expect(bounds!.x, `${label} left edge`).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width, `${label} right edge`).toBeLessThanOrEqual(width);
    }

    if (width === 390 && process.env.CI && !process.env.E2E_BASE_URL) {
      await page.screenshot({ path: testInfo.outputPath('pricing-mobile-390.png'), fullPage: true, animations: 'disabled' });
    }
  }
});

test('student portal uses a bottom navigation on phones', async ({ page }) => {
  await login(page, 'student@demo.local');
  const nav = page.getByRole('navigation', { name: msg('ka', 'account.nav.label') }).last();
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: msg('ka', 'account.nav.progress') }).click();
  await expect(page).toHaveURL(/\/ka\/account\/progress$/);
  expect(await hasNoHorizontalScroll(page)).toBe(true);
});

test('instructor portal fits the phone screen', async ({ page }) => {
  await login(page, 'instructor1@demo.local');
  for (const url of ['/ka/instructor', '/ka/instructor/schedule', '/ka/instructor/availability', '/ka/instructor/vehicles']) {
    await page.goto(url);
    expect(await hasNoHorizontalScroll(page), url).toBe(true);
  }
});
