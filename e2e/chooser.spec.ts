import { expect, test } from '@playwright/test';
import { LOCALES, acceptNecessaryOnly, msg } from './helpers';

for (const locale of LOCALES) {
  test(`home chooser leads to a summary in three steps (${locale})`, async ({ page, context, baseURL }) => {
    await acceptNecessaryOnly(context, baseURL!);
    await page.goto(`/${locale}`);
    await page.getByRole('button', { name: new RegExp(msg(locale, 'chooser.automatic')) }).click();
    await page.getByRole('button', { name: new RegExp(`^${msg(locale, 'chooser.both')}`) }).click();
    await page.getByRole('button', { name: new RegExp(`^${msg(locale, 'chooser.single')}`) }).click();
    await expect(page.getByRole('heading', { name: msg(locale, 'chooser.contactTitle') })).toBeVisible();
    await expect(page.getByText(msg(locale, 'chooser.paySingleValue'), { exact: true })).toBeVisible();
    // Online booking stays available as a secondary path.
    await expect(page.getByRole('link', { name: msg(locale, 'chooser.onlineLink') })).toBeVisible();
  });
}

test('theory goes straight to the summary', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ru');
  await page.getByRole('button', { name: new RegExp(`^${msg('ru', 'chooser.theory')}`) }).click();
  await expect(page.getByRole('heading', { name: msg('ru', 'chooser.contactTitle') })).toBeVisible();
});
