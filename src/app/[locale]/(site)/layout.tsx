import { NextIntlClientProvider } from 'next-intl';
import localFont from 'next/font/local';
import { notFound } from 'next/navigation';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { SiteHeader } from '@/components/site/header';
import { SiteFooter } from '@/components/site/footer';
import { Roadscape } from '@/components/site/roadscape';
import { DemoBanner } from '@/components/site/demo-banner';
import { ConsentBanner } from '@/components/site/consent-banner';
import { ContactFab } from '@/components/site/contact-fab';
import { AnalyticsTracker } from '@/components/site/analytics';
import { getSettings } from '@/server/settings';
import { isPreviewMode } from '@/server/content';
import { PreviewBanner } from '@/components/site/preview-banner';
import { t18n } from '@/lib/i18n-text';
import { pick } from '@/lib/pick';
import { isLocale, type Locale } from '@/lib/locales';
import { CLIENT_NAMESPACES } from '@/lib/site';

const publicFont = localFont({
  src: [
    { path: '../../../fonts/firago/FiraGO-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../../../fonts/firago/FiraGO-Medium.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-public-body',
  display: 'swap',
  preload: true,
});
const displayFont = localFont({
  src: '../../../fonts/galio/123Galio-Bold.ttf',
  weight: '700',
  style: 'normal',
  variable: '--font-public-display',
  display: 'swap',
  preload: true,
});

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const [settings, messages, preview] = await Promise.all([getSettings(), getMessages(), isPreviewMode()]);
  const logoUrl = settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null;
  return (
    <NextIntlClientProvider messages={pick(messages, CLIENT_NAMESPACES)}>
      <div className={`${publicFont.variable} ${displayFont.variable} site-shell site-page`}>
      <Roadscape />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow-md">
        {(messages.common as Record<string, string>).skipToContent}
      </a>
      {preview && <PreviewBanner />}
      {settings.site.demoMode && <DemoBanner locale={locale} />}
      <SiteHeader locale={locale} brandName={t18n(settings.brand.name, locale)} logoUrl={logoUrl} menuClassName={`${publicFont.variable} ${displayFont.variable} site-shell`} />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <SiteFooter locale={locale} settings={settings} logoUrl={logoUrl} />
      <ContactFab locale={locale} settings={settings} />
      <ConsentBanner gaId={settings.analytics.ga4MeasurementId} pixelId={settings.analytics.metaPixelId} />
      <AnalyticsTracker enabled={settings.analytics.firstParty} />
      </div>
    </NextIntlClientProvider>
  );
}
