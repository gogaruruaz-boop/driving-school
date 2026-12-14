import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/site/section';
import { FindBookingForm } from '@/components/booking/find-booking-form';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/manage', 'manage', {}, { noindex: true });
}

export default async function ManageLookupPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('manage');
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('lookupTitle')} description={t('lookupText')} />
      <div className="container-page max-w-xl py-12">
        <FindBookingForm />
      </div>
    </>
  );
}
