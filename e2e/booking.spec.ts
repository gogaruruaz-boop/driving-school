import { expect, test } from '@playwright/test';
import { SITE_LOCALES, acceptNecessaryOnly, msg, uniquePhone } from './helpers';

const CITY = { ka: 'ქალაქი', en: 'City', ru: 'Город' };

// This spec creates real bookings. Never run it against a deployed site: only a local server or CI database.
const REMOTE_TARGET = !!process.env.E2E_BASE_URL && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(process.env.E2E_BASE_URL);
test.skip(REMOTE_TARGET, 'creates real bookings; local or CI only');

for (const locale of SITE_LOCALES) {
  test(`guest books a lesson (${locale})`, async ({ page, context, baseURL }) => {
    await acceptNecessaryOnly(context, baseURL!);
    await page.goto(`/${locale}/booking`);
    await page.getByText(msg(locale, 'transmission.automatic'), { exact: true }).first().click();
    await page.getByText(CITY[locale], { exact: true }).first().click();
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
    // Only pay-after-the-lesson is offered (cash or bank transfer); there is no online payment.
    await expect(page.getByText(msg(locale, 'booking.pay.onSite'), { exact: true })).toBeVisible();
    await expect(page.getByText(msg(locale, 'booking.pay.online'), { exact: true })).toHaveCount(0);
    await page.locator('input[type=checkbox]').first().check();
    await page.getByRole('button', { name: msg(locale, 'booking.confirm') }).click();

    await page.waitForURL(new RegExp(`/${locale}/booking/confirmation`), { timeout: 30_000 });
    await expect(page.getByText(/DS-[A-Z0-9]{6}/).first()).toBeVisible();
    // Calendar export and management are offered on the confirmation page.
    await expect(page.locator('a[href*="/api/ics/"]').first()).toBeVisible();
  });
}

