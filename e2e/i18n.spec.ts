import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, msg } from './helpers';

test('Georgian is the only language on the public site', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(baseURL + '/');
  await expect(page).toHaveURL(/\/ka$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ka');
  await expect(page.getByRole('group', { name: 'Language' })).toHaveCount(0);
  // Old English and Russian links land on the Georgian page.
  await page.goto(baseURL + '/en/pricing');
  await expect(page).toHaveURL(/\/ka\/pricing$/);
  await page.goto(baseURL + '/ru');
  await expect(page).toHaveURL(/\/ka$/);
  await ctx.close();
});

test('public pages render with a Georgian canonical and hreflang', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const path of ['', '/vehicles', '/pricing', '/faq', '/contacts']) {
    const res = await page.goto(`/ka${path}`);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ka');
    await expect(page.locator('link[rel="alternate"][hreflang="ka-GE"]')).toHaveCount(1);
    await expect(page.locator('link[rel="alternate"][hreflang="en-GB"]')).toHaveCount(0);
  }
  await page.goto('/ka/booking');
  await expect(page.getByRole('button', { name: msg('ka', 'common.continue') })).toBeVisible();
});

test('disabled mock exams and gift certificates are not advertised', async ({ page }) => {
  for (const path of ['/ka/mock-exam', '/ka/gift-certificates']) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
  }
});

test('instructors are assigned by the school, not shown or chosen on the site', async ({ page }) => {
  const res = await page.goto('/ka/instructors');
  expect(res?.status()).toBe(404);
  await page.goto('/ka/booking');
  await expect(page.getByText(msg('ka', 'booking.instructorTitle'), { exact: true })).toHaveCount(0);
  await expect(page.getByText(msg('ka', 'booking.summaryRows.instructor'), { exact: true })).toHaveCount(0);
});
