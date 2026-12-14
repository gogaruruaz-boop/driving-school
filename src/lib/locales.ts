export const locales = ['ka', 'en', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'ka';
export const LOCALE_COOKIE = 'NEXT_LOCALE';

export const localeNames: Record<Locale, { native: string; short: string; bcp47: string }> = {
  ka: { native: 'ქართული', short: 'KA', bcp47: 'ka-GE' },
  en: { native: 'English', short: 'EN', bcp47: 'en-GB' },
  ru: { native: 'Русский', short: 'RU', bcp47: 'ru-RU' },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

/**
 * Languages offered on the public website, the auth pages and the student portal.
 * Owner decision (December 2026): Georgian only. The English and Russian catalogues stay in the repo and remain
 * available in the staff areas (admin and instructor portals); add a locale here to bring it back on the site.
 */
export const siteLocales: readonly Locale[] = ['ka'];

/** Staff areas keep every locale so the team can work in the language they prefer. */
const STAFF_PATH = /^\/(?:ka|en|ru)\/(?:admin|instructor)(?:\/|$)/;

/** Whether a locale-prefixed pathname may be served in its locale (otherwise it is redirected to Georgian). */
export function isServedLocalePath(pathname: string): boolean {
  const first = pathname.split('/')[1];
  if (!isLocale(first)) return false;
  return siteLocales.includes(first) || STAFF_PATH.test(pathname);
}

/** Remembers the visitor's language choice (read by src/proxy.ts on the next visit to "/"). Browser only. */
export function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}
