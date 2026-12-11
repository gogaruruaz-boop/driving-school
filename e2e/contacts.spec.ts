import { expect, test } from '@playwright/test';
import { acceptNecessaryOnly, msg } from './helpers';

test('contacts link to the Google Business Profile', async ({ page, context, baseURL }) => {
  await acceptNecessaryOnly(context, baseURL!);
  await page.goto('/ka/contacts');
  const maps = page.getByRole('link', { name: msg('ka', 'contacts.readReviews') });
  await expect(maps).toHaveAttribute('href', /^https:\/\/maps\.app\.goo\.gl\//);
  await expect(maps).toHaveAttribute('target', '_blank');
  // Google content (and its cookies) is never loaded before the visitor asks for the map.
  await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(0);
});
