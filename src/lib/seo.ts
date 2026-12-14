import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { siteLocales, localeNames, defaultLocale, isLocale, type Locale } from './locales';
import { getSiteUrl } from './site-url';

/** A square brand preview keeps the logo legible in small search and social thumbnails. */
export const OG_IMAGE = { url: '/og-image-poti.png', width: 1200, height: 1200 } as const;

export function alternates(locale: Locale, path: string): Metadata['alternates'] {
  const base = getSiteUrl();
  const languages: Record<string, string> = {};
  for (const l of siteLocales) languages[localeNames[l].bcp47] = `${base}/${l}${path}`;
  languages['x-default'] = `${base}/${defaultLocale}${path}`;
  return { canonical: `${base}/${locale}${path}`, languages };
}

/** Localized title/description + canonical + hreflang + Open Graph for a page key in messages `meta.pages`. */
export async function pageMetadata(locale: Locale, path: string, key: string, vars: Record<string, string> = {}, opts: { noindex?: boolean; title?: string; description?: string } = {}): Promise<Metadata> {
  // Metadata can run before the locale layout rejects an unknown root segment (e.g. /ads.txt).
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'meta' });
  const title = opts.title ?? t(`pages.${key}.title`, vars);
  const description = opts.description ?? t(`pages.${key}.description`, vars);
  return {
    title: key === 'home' ? { absolute: `${title}` } : title,
    description,
    alternates: alternates(locale, path),
    openGraph: {
      type: 'website',
      siteName: t('siteName'),
      title,
      description,
      url: `${getSiteUrl()}/${locale}${path}`,
      locale: localeNames[locale].bcp47.replace('-', '_'),
      images: [{ ...OG_IMAGE, alt: t('ogImageAlt') }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE.url] },
    robots: opts.noindex ? { index: false, follow: false } : undefined,
  };
}
