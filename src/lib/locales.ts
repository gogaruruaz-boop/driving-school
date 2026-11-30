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

/** Remembers the visitor's language choice (read by src/proxy.ts on the next visit to "/"). Browser only. */
export function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}
