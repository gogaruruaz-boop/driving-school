import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { PageHero, Section, SectionHeader } from '@/components/site/section';
import { ContactBlock, LocationsList } from '@/components/site/blocks';
import { getLocations } from '@/server/catalog';
import { getSettings } from '@/server/settings';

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
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        <ContactBlock settings={settings} locale={locale} />
      </Section>
      <Section tone="surface">
        <SectionHeader title={t('locationsTitle')} />
        <LocationsList locations={locations} locale={locale} />
      </Section>
    </>
  );
}
