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
