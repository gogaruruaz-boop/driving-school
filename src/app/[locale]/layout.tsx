import type { Metadata, Viewport } from 'next';
import { Noto_Sans, Noto_Sans_Georgian } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Toaster } from 'sonner';
import { routing } from '@/i18n/routing';
import { getSettings } from '@/server/settings';
import { t18n } from '@/lib/i18n-text';
import { localeNames, type Locale } from '@/lib/locales';
import { getSiteUrl } from '@/lib/site-url';
import { OG_IMAGE } from '@/lib/seo';
import { ServiceWorkerRegistrar } from '@/components/site/sw-registrar';
import '../globals.css';

// Only the Latin subset is preloaded: the public site is Georgian. Cyrillic and Latin Extended are still declared
// (unicode-range) and download on demand in the staff areas.
const notoSans = Noto_Sans({ subsets: ['latin'], variable: '--font-noto-sans', display: 'swap' });
const notoGeorgian = Noto_Sans_Georgian({ subsets: ['georgian'], variable: '--font-noto-georgian', display: 'swap' });

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const settings = await getSettings();
  const t = await getTranslations({ locale, namespace: 'meta' });
  const name = t18n(settings.brand.name, locale as Locale);
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: `${name} — ${t('defaultTitle')}`, template: `%s — ${name}` },
    description: t('defaultDescription'),
    applicationName: name,
    manifest: '/manifest.webmanifest',
    appleWebApp: { capable: true, title: name, statusBarStyle: 'default' },
    icons: { icon: [{ url: '/icons/favicon-96.png', type: 'image/png', sizes: '96x96' }, { url: '/icons/icon.svg', type: 'image/svg+xml' }, { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' }], apple: '/icons/apple-touch-icon.png' },
    openGraph: { siteName: name, locale: localeNames[locale as Locale]?.bcp47.replace('-', '_'), type: 'website', images: [{ ...OG_IMAGE, alt: t('ogImageAlt') }] },
    formatDetection: { telephone: false },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const settings = await getSettings();
  return (
    <html lang={locale} className={`${notoSans.variable} ${notoGeorgian.variable}`} style={{ ['--brand' as string]: settings.brand.accentColor }}>
      <body className="min-h-dvh">
        {children}
        <Toaster position="top-center" toastOptions={{ className: 'font-sans' }} />
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
