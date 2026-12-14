import { expect, test } from '@playwright/test';
import { login } from './helpers';

test.describe('role-based access', () => {
  const cases: { email: string; home: RegExp; allowed: string[]; forbidden: string[] }[] = [
    { email: 'owner@demo.local', home: /\/ka\/admin$/, allowed: ['/ka/admin/finance', '/ka/admin/settings', '/ka/admin/users'], forbidden: [] },
    { email: 'reception@demo.local', home: /\/ka\/admin$/, allowed: ['/ka/admin/bookings', '/ka/admin/calendar'], forbidden: ['/ka/admin/finance', '/ka/admin/settings', '/ka/admin/users'] },
    { email: 'accountant@demo.local', home: /\/ka\/admin$/, allowed: ['/ka/admin/finance', '/ka/admin/payments'], forbidden: ['/ka/admin/bookings/new', '/ka/admin/settings'] },
    { email: 'instructor1@demo.local', home: /\/ka\/instructor$/, allowed: ['/ka/instructor/schedule', '/ka/instructor/students'], forbidden: ['/ka/admin', '/ka/admin/customers'] },
    { email: 'student@demo.local', home: /\/ka\/account$/, allowed: ['/ka/account/lessons', '/ka/account/progress'], forbidden: ['/ka/admin', '/ka/instructor'] },
  ];

  for (const c of cases) {
    test(c.email, async ({ page }) => {
      await login(page, c.email);
      await expect(page).toHaveURL(c.home);
      for (const url of c.allowed) {
        const res = await page.goto(url);
        expect(res?.status(), url).toBe(200);
        expect(page.url(), url).not.toContain('/forbidden');
      }
      for (const url of c.forbidden) {
        await page.goto(url);
        expect(page.url(), url).toMatch(/\/forbidden$/);
      }
    });
  }

  test('anonymous visitors are sent to sign in', async ({ page }) => {
    for (const url of ['/ka/account', '/ka/admin', '/ka/instructor', '/ka/checkin/DS-AAAAAA']) {
      await page.goto(url);
      await expect(page).toHaveURL(/\/ka\/login/);
    }
  });
});
