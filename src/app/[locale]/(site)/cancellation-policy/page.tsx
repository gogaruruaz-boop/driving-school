import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/site/section';
import { Markdown } from '@/components/site/markdown';
import { getLegalDocument } from '@/server/catalog';
import { isPreviewMode } from '@/server/content';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
import { formatDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/cancellation-policy', 'cancellation');
}

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('legal');
  const doc = await getLegalDocument('cancellation', await isPreviewMode());
  if (!doc) notFound();
  return (
    <>
      <PageHero title={t18n(doc.title, locale)} description={t('updated', { date: formatDate(doc.updated_at, locale, 'medium'), version: doc.version })} />
      <div className="container-page max-w-3xl py-12">
        <Markdown text={t18n(doc.body, locale)} className="prose-legal grid gap-4" />
      </div>
    </>
  );
}
