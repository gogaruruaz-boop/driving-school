import fs from 'node:fs';
import path from 'node:path';
import { expect, type BrowserContext, type Page } from '@playwright/test';

export const LOCALES = ['ka', 'en', 'ru'] as const;
export type Loc = (typeof LOCALES)[number];
/** Languages served on the public site (see siteLocales in src/lib/locales.ts). */
export const SITE_LOCALES = ['ka'] as const;

type Tree = { [k: string]: Tree | string };
const cache = new Map<Loc, Tree>();

/** Reads a message from the same catalogues the app uses, so tests follow copy changes in every language. */
export function msg(locale: Loc, key: string): string {
  if (!cache.has(locale)) {
    const read = (f: string) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')) as Tree;
    const merge = (a: Tree, b: Tree): Tree => {
      for (const [k, v] of Object.entries(b)) a[k] = typeof v === 'object' && typeof a[k] === 'object' ? merge({ ...(a[k] as Tree) }, v) : v;
      return a;
    };
    cache.set(locale, merge(merge(read(`messages/${locale}.json`), read(`messages/app/${locale}.json`)), read(`messages/admin/${locale}.json`)));
  }
  let cur: Tree | string = cache.get(locale)!;
  for (const part of key.split('.')) cur = (cur as Tree)[part];
  if (typeof cur !== 'string') throw new Error(`missing message ${locale}:${key}`);
  return cur;
}

export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'Demo-Password-2026';

/** Hides the consent banner (consent is tested separately) so it never covers controls. */
export async function acceptNecessaryOnly(ctx: BrowserContext, baseURL: string) {
  await ctx.addCookies([{ name: 'ds_consent', value: 'necessary', url: baseURL }]);
}

export async function login(page: Page, email: string) {
  await page.goto('/ka/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', DEMO_PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith('/login')), page.click('form button[type=submit]')]);
}

/** Document is not wider than the viewport (no sideways scrolling). */
export async function hasNoHorizontalScroll(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
}

/** Full-page screenshots must include the existing below-the-fold, lazy-loaded vehicle images. */
export async function prepareHomeScreenshot(page: Page) {
  for (const image of await page.locator('#fleet img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

export function uniquePhone() {
  return `5${String(Date.now()).slice(-8)}`;
}
