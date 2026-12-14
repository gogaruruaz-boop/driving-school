import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, hasNoHorizontalScroll, msg, prepareHomeScreenshot } from './helpers';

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
  await expect(page.locator('[data-home-prices]').getByText('40 ₾', { exact: true })).toBeVisible();
  await expect(page.locator('[data-home-prices]').getByText('45 ₾', { exact: true })).toBeVisible();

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
    expect(price, 'the chosen lesson shows the approved current rate').toBe(choice.practice === 'city' ? '40 ₾' : '45 ₾');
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

test('one to four city routes use the per-route price in WhatsApp without creating a combined calendar booking', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka');
  const chooser = page.getByRole('region', { name: msg('ka', 'chooser.title'), exact: true });
  await chooser.getByRole('button', { name: msg('ka', 'chooser.automatic'), exact: true }).click();
  await chooser.getByRole('button', { name: new RegExp(`^${escapeRegExp(msg('ka', 'chooser.city'))}(?:\\s|$)`) }).click();
  const wa = chooser.getByRole('link', { name: msg('ka', 'chooser.whatsapp'), exact: true });
  for (const count of [1, 2, 3, 4]) {
    const price = `${40 * count} ₾`;
    const selection = msg('ka', 'chooser.routeSelection').replace('{count}', String(count)).replace('{price}', price);
    const routes = chooser.getByRole('button', { name: selection, exact: true });
    await expect(routes).toContainText(price);
    await routes.click();
    await expect(routes).toHaveAttribute('aria-pressed', 'true');
    const message = new URL((await wa.getAttribute('href'))!).searchParams.get('text')!;
    expect(message).toContain(count === 1 ? msg('ka', 'chooser.perRoute').replace('{price}', price) : selection);
    const calendar = chooser.getByRole('link', { name: msg('ka', 'chooser.onlineLink'), exact: true });
    const calendarUrl = new URL((await calendar.getAttribute('href'))!, baseURL);
    expect(calendarUrl.pathname).toBe('/ka/booking');
    expect(calendarUrl.searchParams.get('transmission')).toBe('automatic');
    expect(calendarUrl.searchParams.get('service')).toBeTruthy();
    expect([...calendarUrl.searchParams.keys()].sort()).toEqual(['service', 'transmission']);
    if (count > 1) {
      expect(message).toContain(msg('ka', 'chooser.msg.arrangeTogether'));
      await expect(chooser.getByText(msg('ka', 'chooser.calendarSingleLesson'), { exact: true })).toBeVisible();
    }
  }
});

test('ground and city stay selected together and quote all route counts through WhatsApp on small phones', async ({ page, context, baseURL }, testInfo) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/ka');
    const chooser = page.getByRole('region', { name: msg('ka', 'chooser.title'), exact: true });
    const automatic = chooser.getByRole('button', { name: msg('ka', 'chooser.automatic'), exact: true });
    const ground = chooser.getByRole('button', { name: new RegExp(`^${escapeRegExp(msg('ka', 'chooser.ground'))}(?:\\s|$)`) });
    const city = chooser.getByRole('button', { name: new RegExp(`^${escapeRegExp(msg('ka', 'chooser.city'))}(?:\\s|$)`) });
    await ground.click();
    await city.click();
    // Counts are offered before a gearbox is chosen; choosing it preserves both practices.
    const oneRoute = msg('ka', 'chooser.routeSelection').replace('{count}', '1').replace('{price}', '40 ₾');
    await expect(chooser.getByRole('button', { name: oneRoute, exact: true })).toBeVisible();
    await automatic.click();
    await expect(ground).toHaveAttribute('aria-pressed', 'true');
    await expect(city).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.getByRole('link', { name: msg('ka', 'chooser.onlineLink'), exact: true })).toHaveCount(0);
    await expect(chooser.getByText(msg('ka', 'chooser.combinedWhatsapp'), { exact: true })).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });

    for (const count of [1, 2, 3, 4]) {
      const cityPrice = `${40 * count} ₾`;
      const selection = msg('ka', 'chooser.routeSelection').replace('{count}', String(count)).replace('{price}', cityPrice);
      const routes = chooser.getByRole('button', { name: selection, exact: true });
      await routes.click();
      const total = `${45 + 40 * count} ₾`;
      await expect(chooser.locator('dl').getByText(total, { exact: true })).toBeVisible();
      const wa = chooser.getByRole('link', { name: msg('ka', 'chooser.whatsapp'), exact: true });
      const message = new URL((await wa.getAttribute('href'))!).searchParams.get('text')!;
      expect(message).toContain(msg('ka', 'chooser.groundSelection').replace('{price}', '45 ₾'));
      expect(message).toContain(selection);
      expect(message).toContain(msg('ka', 'chooser.msg.total').replace('{price}', total));
      expect(message).toContain(msg('ka', 'chooser.msg.arrangeTogether'));
      expect(await hasNoHorizontalScroll(page), `chooser at ${width}px, ${count} routes`).toBe(true);
      const amount = routes.getByText(cityPrice, { exact: true });
      const bounds = await amount.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    }
    if (width === 390 && process.env.CI && !process.env.E2E_BASE_URL) {
      await chooser.screenshot({ path: testInfo.outputPath('chooser-combined-390.png'), animations: 'disabled' });
    }
    // Removing the ground preserves city count and gearbox, and restores the single-lesson calendar link.
    await ground.click();
    await expect(ground).toHaveAttribute('aria-pressed', 'false');
    await expect(city).toHaveAttribute('aria-pressed', 'true');
    await expect(automatic).toHaveAttribute('aria-pressed', 'true');
    const fourRoutes = msg('ka', 'chooser.routeSelection').replace('{count}', '4').replace('{price}', '160 ₾');
    await expect(chooser.getByRole('button', { name: fourRoutes, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.getByRole('link', { name: msg('ka', 'chooser.onlineLink'), exact: true })).toBeVisible();
  }
});

test('public navigation provides staff access without student account links', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const path of ['/ka', '/ka/pricing', '/ka/booking']) {
    await page.goto(path);
    await expect(page.locator('a[href^="/ka/account"], a[href^="/ka/register"], a[href^="/ka/login"]')).toHaveCount(0);
    await expect(page.locator('footer a[href$="/admin"]')).toBeVisible();
  }
});

test('service vehicle cards keep the selected service price, billing unit and guest booking context', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  for (const offer of [
    { path: '/ka/stage-1', price: '45 ₾', unit: msg('ka', 'common.unit.hours').replace('{count}', '1') },
    { path: '/ka/stage-2', price: '40 ₾', unit: msg('ka', 'common.unit.route') },
  ]) {
    await page.goto(offer.path);
    const mainBooking = page.locator('main a[href*="/booking?service="]').first();
    const serviceId = new URL((await mainBooking.getAttribute('href'))!, baseURL).searchParams.get('service');
    expect(serviceId).toBeTruthy();
    const cards = page.locator('article').filter({ has: page.locator('a[href*="/booking?vehicle="]') });
    expect(await cards.count()).toBeGreaterThan(0);
    for (const card of await cards.all()) {
      await expect(card).toContainText(offer.price);
      await expect(card).toContainText(`/ ${offer.unit}`);
      const href = await card.getByRole('link', { name: msg('ka', 'common.book'), exact: true }).getAttribute('href');
      const booking = new URL(href!, baseURL);
      expect(booking.pathname).toBe('/ka/booking');
      expect(booking.searchParams.get('service')).toBe(serviceId);
      expect(booking.searchParams.get('vehicle')).toBeTruthy();
      expect(booking.searchParams.get('duration')).toBeTruthy();
    }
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
