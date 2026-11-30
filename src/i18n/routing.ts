import { defineRouting } from 'next-intl/routing';
import { defaultLocale, locales, LOCALE_COOKIE } from '@/lib/locales';

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'always',
  // First-time visitors always get Georgian: we do not negotiate from Accept-Language.
  // Returning visitors are redirected to their saved language by src/proxy.ts.
  localeDetection: false,
  localeCookie: { name: LOCALE_COOKIE, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' },
});
