import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { siteLocales, localeNames, defaultLocale, type Locale } from './locales';

const base = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export function alternates(locale: Locale, path: string): Metadata['alternates'] {
  const languages: Record<string, string> = {};
  for (const l of siteLocales) languages[localeNames[l].bcp47] = `${base()}/${l}${path}`;
  languages['x-default'] = `${base()}/${defaultLocale}${path}`;
  return { canonical: `${base()}/${locale}${path}`, languages };
}

/** Localized title/description + canonical + hreflang + Open Graph for a page key in messages `meta.pages`. */
export async function pageMetadata(locale: Locale, path: string, key: string, vars: Record<string, string> = {}, opts: { noindex?: boolean; title?: string; description?: string } = {}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'meta' });
  const title = opts.title ?? t(`pages.${key}.title`, vars);
  const description = opts.description ?? t(`pages.${key}.description`, vars);
  return {
    title: key === 'home' ? { absolute: `${title}` } : title,
    description,
    alternates: alternates(locale, path),
    openGraph: { title, description, url: `${base()}/${locale}${path}`, locale: localeNames[locale].bcp47.replace('-', '_') },
    twitter: { card: 'summary_large_image', title, description },
    robots: opts.noindex ? { index: false, follow: false } : undefined,
  };
}
