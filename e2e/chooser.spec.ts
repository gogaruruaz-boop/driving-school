import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, msg, prepareHomeScreenshot } from './helpers';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('home offers prices, WhatsApp and a guest calendar before any choices', async ({ page, context, baseURL }, testInfo) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka');
  const chooser = page.getByRole('region', { name: msg('ka', 'chooser.title'), exact: true });
  const whatsapp = chooser.getByRole('link', { name: msg('ka', 'chooser.whatsapp'), exact: true });
  await expect(whatsapp).toBeVisible();
  await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
  const calendar = chooser.getByRole('link', { name: msg('ka', 'chooser.onlineLink'), exact: true });
  await expect(calendar).toBeVisible();
  await expect(calendar).toHaveAttribute('href', /\/ka\/booking$/);

  const hero = page.locator('#start');
  const heroWhatsapp = hero.getByRole('link', { name: msg('ka', 'home.refresh.whatsapp'), exact: true });
  await expect(heroWhatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
  const heroCalendar = hero.getByRole('link', { name: msg('ka', 'home.refresh.calendar'), exact: true });
  await expect(heroCalendar).toHaveAttribute('href', /\/ka\/booking$/);

  const prices = page.locator('[data-home-prices]').getByText(/\d[\d\s.,]*\s*₾/);
  expect(await prices.count()).toBeGreaterThanOrEqual(2);
  for (const price of await prices.all()) await expect(price).toBeVisible();

  if (process.env.CI && !process.env.E2E_BASE_URL) {
    await page.evaluate(async () => { await document.fonts.ready; });
    await prepareHomeScreenshot(page);
    await page.screenshot({ path: testInfo.outputPath('home-desktop.png'), fullPage: true, animations: 'disabled' });
  }

  await heroCalendar.click();
  await expect(page).toHaveURL(/\/ka\/booking$/);
  await expect(page.getByRole('heading', { name: msg('ka', 'booking.title'), exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: msg('ka', 'common.continue'), exact: true })).toBeVisible();
});

for (const choice of [
  { transmission: 'automatic', practice: 'city', unit: 'perRoute', practiceFirst: false },
  { transmission: 'manual', practice: 'ground', unit: 'perHour', practiceFirst: true },
] as const) {
  test(`${choice.transmission} ${choice.practice} prepares the quoted WhatsApp message and calendar selection`, async ({ page, context, baseURL }) => {
    await acceptNecessaryOnly(context, baseURL!);
    await page.goto('/ka');
    const chooser = page.getByRole('region', { name: msg('ka', 'chooser.title'), exact: true });
    const transmission = chooser.getByRole('button', { name: msg('ka', `chooser.${choice.transmission}`), exact: true });
    const practice = chooser.getByRole('button', { name: new RegExp(`^${escapeRegExp(msg('ka', `chooser.${choice.practice}`))}(?:\\s|$)`) });

    // The customer can choose either preference first, without advancing through a wizard.
    if (choice.practiceFirst) {
      await practice.click();
      await transmission.click();
    } else {
      await transmission.click();
      await practice.click();
    }
    await expect(transmission).toHaveAttribute('aria-pressed', 'true');
    await expect(practice).toHaveAttribute('aria-pressed', 'true');

    const price = (await practice.innerText()).match(/\d[\d\s.,]*\s*₾/)?.[0].trim();
    expect(price, 'the chosen lesson shows its current price').toBeTruthy();
    const rate = msg('ka', `chooser.${choice.unit}`).replace('{price}', price!);
    await expect(practice).toContainText(rate);

    // Inspect the prepared message without opening WhatsApp or sending anything.
    const wa = chooser.getByRole('link', { name: msg('ka', 'chooser.whatsapp'), exact: true });
    const waUrl = new URL((await wa.getAttribute('href'))!);
    expect(waUrl.hostname).toBe('wa.me');
    const message = waUrl.searchParams.get('text')!;
    expect(message).toContain(msg('ka', 'chooser.msg.transmission').replace('{value}', msg('ka', `chooser.${choice.transmission}`)));
    expect(message).toContain(msg('ka', 'chooser.msg.price').replace('{value}', rate));
    const practicePrefix = msg('ka', 'chooser.msg.practice').split('{value}')[0];
    const practiceName = message.split('\n').find((line) => line.startsWith(practicePrefix))?.slice(practicePrefix.length).trim();
    expect(practiceName, 'the message names the actual lesson').toBeTruthy();

    const calendar = chooser.getByRole('link', { name: msg('ka', 'chooser.onlineLink'), exact: true });
    const calendarUrl = new URL((await calendar.getAttribute('href'))!, baseURL);
    expect(calendarUrl.pathname).toBe('/ka/booking');
    expect(calendarUrl.searchParams.get('transmission')).toBe(choice.transmission);
    expect(calendarUrl.searchParams.get('service')).toBeTruthy();
    await calendar.click();

    // The calendar opens for a guest with the same transmission and lesson already selected.
    await expect(page).toHaveURL(calendarUrl.toString());
    await expect(page.getByRole('group', { name: msg('ka', 'booking.transmissionTitle'), exact: true })
      .getByRole('radio', { name: new RegExp(`^${escapeRegExp(msg('ka', `transmission.${choice.transmission}`))}(?:\\s|$)`) })).toBeChecked();
    await expect(page.getByRole('group', { name: msg('ka', 'booking.serviceTitle'), exact: true })
      .getByRole('radio', { name: new RegExp(`^${escapeRegExp(practiceName!)}(?:\\s|$)`) })).toBeChecked();
    await expect(page.getByRole('button', { name: msg('ka', 'common.continue'), exact: true })).toBeEnabled();
  });
}

test('public navigation provides staff access without student account links', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const path of ['/ka', '/ka/pricing', '/ka/booking']) {
    await page.goto(path);
    await expect(page.locator('a[href^="/ka/account"], a[href^="/ka/register"], a[href^="/ka/login"]')).toHaveCount(0);
    await expect(page.locator('footer a[href$="/admin"]')).toBeVisible();
  }
});

test('floating contact offers one direct WhatsApp link', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka/pricing');
  const contact = page.getByRole('navigation', { name: msg('ka', 'contactFab.label'), exact: true });
  await expect(contact.getByRole('link')).toHaveCount(1);
  const whatsapp = contact.getByRole('link', { name: msg('ka', 'contactFab.whatsapp'), exact: true });
  await expect(whatsapp).toBeVisible();
  await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
});
