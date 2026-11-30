import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { PageHero, Section } from '@/components/site/section';
import { FaqList } from '@/components/site/blocks';
import { JsonLd } from '@/components/site/json-ld';
import { getFaqs } from '@/server/catalog';
import { t18n } from '@/lib/i18n-text';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/faq', 'faq');
}

export default async function FaqPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('faqPage');
  const faqs = await getFaqs();
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({ '@type': 'Question', name: t18n(f.question, locale), acceptedAnswer: { '@type': 'Answer', text: t18n(f.answer, locale) } })),
        }}
      />
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        <div className="max-w-3xl">
          <FaqList items={faqs} locale={locale} />
        </div>
      </Section>
    </>
  );
}
