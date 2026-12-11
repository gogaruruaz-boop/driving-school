import { z } from 'zod';
import { defaultLocale, locales, type Locale } from './locales';

export type I18nText = Partial<Record<Locale, string>>;

export const i18nTextSchema = z.object({
  ka: z.string().max(20000).optional().default(''),
  en: z.string().max(20000).optional().default(''),
  ru: z.string().max(20000).optional().default(''),
});

/** Picks the text for a locale, falling back to Georgian, then any non-empty value. */
export function t18n(value: I18nText | null | undefined, locale: Locale): string {
  if (!value) return '';
  const direct = value[locale];
  if (direct && direct.trim()) return direct;
  const fallback = value[defaultLocale];
  if (fallback && fallback.trim()) return fallback;
  for (const l of locales) {
    const v = value[l];
    if (v && v.trim()) return v;
  }
  return '';
}

export function i18n(ka: string, en: string, ru: string): I18nText {
  return { ka, en, ru };
}
