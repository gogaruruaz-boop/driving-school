import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { SiteHeader } from '@/components/site/header';
import { SiteFooter } from '@/components/site/footer';
import { DemoBanner } from '@/components/site/demo-banner';
import { ConsentBanner } from '@/components/site/consent-banner';
import { ContactFab } from '@/components/site/contact-fab';
import { AnalyticsTracker } from '@/components/site/analytics';
import { getSettings } from '@/server/settings';
import { isPreviewMode } from '@/server/content';
import { PreviewBanner } from '@/components/site/preview-banner';
import { optionalUser } from '@/server/auth/guards';
import { t18n } from '@/lib/i18n-text';
import { pick } from '@/lib/pick';
import type { Locale } from '@/lib/locales';
import { accountHrefFor, CLIENT_NAMESPACES } from '@/lib/site';

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const [settings, user, messages, preview] = await Promise.all([getSettings(), optionalUser(), getMessages(), isPreviewMode()]);
  const logoUrl = settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null;
  return (
    <NextIntlClientProvider messages={pick(messages, CLIENT_NAMESPACES)}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow-md">
        {(messages.common as Record<string, string>).skipToContent}
      </a>
      {preview && <PreviewBanner />}
      {settings.site.demoMode && <DemoBanner locale={locale} />}
      <SiteHeader locale={locale} brandName={t18n(settings.brand.name, locale)} logoUrl={logoUrl} accountHref={accountHrefFor(user?.role)} />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <SiteFooter locale={locale} settings={settings} logoUrl={logoUrl} />
      <ContactFab locale={locale} settings={settings} />
      <ConsentBanner gaId={settings.analytics.ga4MeasurementId} pixelId={settings.analytics.metaPixelId} />
      <AnalyticsTracker enabled={settings.analytics.firstParty} />
    </NextIntlClientProvider>
  );
}
