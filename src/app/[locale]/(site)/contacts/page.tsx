import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { PageHero, Section, SectionHeader } from '@/components/site/section';
import { ContactBlock, GoogleProfileLinks, LocationsList } from '@/components/site/blocks';
import { MapEmbed } from '@/components/site/map-embed';
import { mapEmbedSrc } from '@/lib/google-maps';
import { getLocations } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { Breadcrumbs } from '@/components/site/breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/contacts', 'contacts');
}

export default async function ContactsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('contacts');
  const [settings, locations] = await Promise.all([getSettings(), getLocations()]);
  const embed = mapEmbedSrc(settings.contact.mapEmbedUrl);
  return (
    <>
      <Breadcrumbs locale={locale} path="/contacts" title={t('title')} />
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        <div className="grid gap-5">
          <ContactBlock settings={settings} locale={locale} />
          <GoogleProfileLinks settings={settings} />
          {settings.contact.googleReviewUrl && <p className="text-sm leading-relaxed text-muted-foreground">{t('reviewNote')}</p>}
          {embed && <MapEmbed src={embed} title={t('mapTitle')} showLabel={t('showMap')} note={t('mapNote')} />}
        </div>
      </Section>
      <Section tone="surface">
        <SectionHeader title={t('locationsTitle')} />
        <LocationsList locations={locations} locale={locale} />
      </Section>
    </>
  );
}
