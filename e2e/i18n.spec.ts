import { expect, test } from '@playwright/test';
import { LOCALES, acceptNecessaryOnly, msg } from './helpers';

test('language switch keeps the page and is remembered', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka/pricing');
  await page.getByRole('group', { name: 'Language' }).first().getByRole('button', { name: 'EN' }).click();
  await expect(page).toHaveURL(/\/en\/pricing$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
});

test('Georgian is the default language', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(baseURL + '/');
  await expect(page).toHaveURL(/\/ka$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ka');
  await ctx.close();
});

for (const locale of LOCALES) {
  test(`public pages render in ${locale} with hreflang alternates`, async ({ page }) => {
    for (const path of ['', '/vehicles', '/pricing', '/faq', '/gift-certificates']) {
      const res = await page.goto(`/${locale}${path}`);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('link[rel="alternate"][hreflang="ka-GE"]')).toHaveCount(1);
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
    }
    await page.goto(`/${locale}/booking`);
    await expect(page.getByRole('button', { name: msg(locale, 'common.continue') })).toBeVisible();
  });
}
