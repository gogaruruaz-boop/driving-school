import { test, expect } from '@playwright/test';
import { acceptNecessaryOnly, hasNoHorizontalScroll, msg } from './helpers';

test('route guide is linked, priced from the catalogue and has visible matching breadcrumbs', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/ka/poti-routes');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(msg('ka', 'routeGuide.title'));
  await expect(page.getByRole('navigation', { name: msg('ka', 'breadcrumbs.label') })).toBeVisible();
  await expect(page.getByRole('link', { name: msg('ka', 'routeGuide.sourceLink') })).toHaveAttribute('href', 'https://www.sa.gov.ge/d/normativeacts?page=1');
  for (const amount of ['40', '80', '120', '160']) await expect(page.locator('aside dd').filter({ hasText: new RegExp(`${amount}\\s*₾`) })).toHaveCount(1);
  expect(await hasNoHorizontalScroll(page)).toBe(true);
  const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
  const trail = schema.map((text) => JSON.parse(text)).find((item) => item['@type'] === 'BreadcrumbList');
  expect(trail.itemListElement).toHaveLength(2);
  expect(trail.itemListElement[1].item).toMatch(/\/ka\/poti-routes$/);
  await expect(page.locator('footer a[href="/ka/poti-routes"]')).toBeVisible();
});

test('city copy permits 1–4 routes and review links use the actual school profile', async ({ page }) => {
  await page.goto('/ka/stage-2');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(msg('ka', 'servicePage.titles.stage2'));
  await expect(page.getByText('სულ საჭიროა 4 მარშრუტის გავლა', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('link', { name: msg('ka', 'servicePage.details.guide') })).toHaveAttribute('href', '/ka/poti-routes');
  await page.goto('/ka/contacts');
  await expect(page.getByRole('link', { name: msg('ka', 'contacts.leaveReview') })).toHaveAttribute('href', 'https://g.page/r/CWtfR0Fo80UUEAI/review');
  await expect(page.getByRole('link', { name: msg('ka', 'contacts.readReviews') })).toHaveAttribute('href', 'https://maps.app.goo.gl/5SUGRsFDh9FmeBot5');
  await expect(page.locator('iframe')).toHaveCount(0);
});
