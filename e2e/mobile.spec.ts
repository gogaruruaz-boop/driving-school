import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, hasNoHorizontalScroll, login, msg } from './helpers';

test('public pages fit the phone screen and the home page starts with the chooser', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const url of ['/ka', '/ka/vehicles', '/ka/pricing', '/ka/booking', '/ka/contacts', '/ka/faq']) {
    await page.goto(url);
    expect(await hasNoHorizontalScroll(page), url).toBe(true);
  }
  await page.goto('/ka');
  await expect(page.getByRole('heading', { name: msg('ka', 'chooser.kindTitle') })).toBeVisible();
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

    if (width === 390) {
      await individualPrices.screenshot({ path: testInfo.outputPath('pricing-mobile-390.png') });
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
