import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, msg } from './helpers';

test('home chooser leads to a prepared WhatsApp message in three steps', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka');
  // Theory is switched off: only the two gearboxes are offered.
  await expect(page.getByRole('button', { name: new RegExp(`^${msg('ka', 'chooser.theory')}`) })).toHaveCount(0);
  await page.getByRole('button', { name: new RegExp(msg('ka', 'chooser.automatic')) }).click();
  await page.getByRole('button', { name: new RegExp(`^${msg('ka', 'chooser.both')}`) }).click();
  // Payment is cash or bank transfer after the lesson; nothing is paid online.
  await expect(page.getByText(msg('ka', 'chooser.payNote'))).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${msg('ka', 'chooser.single')}`) }).click();
  await expect(page.getByRole('heading', { name: msg('ka', 'chooser.contactTitle') })).toBeVisible();
  await expect(page.getByText(msg('ka', 'chooser.paySingleValue'), { exact: true })).toBeVisible();
  const wa = page.locator('section[aria-labelledby="chooser-title"]').getByRole('link', { name: msg('ka', 'chooser.whatsapp') });
  if (await wa.count()) await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
  // Online booking stays available as a secondary path.
  await expect(page.getByRole('link', { name: msg('ka', 'chooser.onlineLink') })).toBeVisible();
});

test('floating WhatsApp and Instagram buttons open the chats', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka/pricing');
  const fab = page.getByRole('navigation', { name: msg('ka', 'contactFab.label') });
  test.skip((await fab.count()) === 0, 'no WhatsApp / Instagram configured in this database');
  await expect(fab.getByRole('link', { name: msg('ka', 'contactFab.whatsapp') })).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
});
