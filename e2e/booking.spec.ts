import { expect, test } from '@playwright/test';
import { LOCALES, acceptNecessaryOnly, msg, uniquePhone } from './helpers';

const STAGE2 = { ka: 'II ეტაპი — ქალაქში მართვა', en: 'Stage 2 — city driving', ru: 'II этап — вождение в городе' };

for (const locale of LOCALES) {
  test(`guest books a lesson (${locale})`, async ({ page, context, baseURL }) => {
    await acceptNecessaryOnly(context, baseURL!);
    await page.goto(`/${locale}/booking`);
    await page.getByText(msg(locale, 'transmission.automatic'), { exact: true }).first().click();
    await page.getByText(STAGE2[locale]).click();
    await page.getByRole('button', { name: msg(locale, 'common.continue') }).click();

    // Real availability from the API: pick the first free time.
    const slot = page.locator('[role="option"]').first();
    await expect(slot).toBeVisible({ timeout: 30_000 });
    await slot.click();
    await page.getByRole('button', { name: msg(locale, 'common.continue') }).click();

    await page.fill('#fullName', 'E2E Student');
    await page.fill('#phone', uniquePhone());
    await page.getByRole('button', { name: msg(locale, 'common.continue') }).click();

    await expect(page.getByText(msg(locale, 'booking.paymentTitle'))).toBeVisible({ timeout: 30_000 });
    await page.locator('input[type=checkbox]').first().check();
    await page.getByRole('button', { name: msg(locale, 'booking.confirm') }).click();

    await page.waitForURL(new RegExp(`/${locale}/booking/confirmation`), { timeout: 30_000 });
    await expect(page.getByText(/DS-[A-Z0-9]{6}/).first()).toBeVisible();
    // Calendar export and management are offered on the confirmation page.
    await expect(page.locator('a[href*="/api/ics/"]').first()).toBeVisible();
  });
}

