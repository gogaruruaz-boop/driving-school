import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { PageHero, Section } from '@/components/site/section';
import { Markdown } from '@/components/site/markdown';
import { HowItWorks } from '@/components/site/blocks';
import { getContent, getPublicVehicles, getShowcaseInstructors } from '@/server/catalog';
import { t18n } from '@/lib/i18n-text';
import { isPreviewMode } from '@/server/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/about', 'about');
}

export default async function AboutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('about');
  const [content, vehicles, instructors] = await Promise.all([isPreviewMode().then((pv) => getContent(['about.body'], pv)), getPublicVehicles(), getShowcaseInstructors()]);
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} />
      <Section>
        <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
          <Markdown text={t18n(content['about.body'], locale)} className="grid gap-4 text-[16px] leading-relaxed text-muted-foreground" />
          <dl className="grid content-start gap-px overflow-hidden rounded-lg border border-border bg-border">
            <div className="bg-background p-5"><dt className="text-sm text-muted-foreground">{t('vehicles')}</dt><dd className="mt-1 text-2xl font-semibold tabular">{vehicles.length}</dd></div>
            {instructors.length > 0 && (
              <div className="bg-background p-5"><dt className="text-sm text-muted-foreground">{t('instructors')}</dt><dd className="mt-1 text-2xl font-semibold tabular">{instructors.length}</dd></div>
            )}
            <div className="bg-background p-5"><dt className="text-sm text-muted-foreground">{t('transmissions')}</dt><dd className="mt-1 text-sm">{t('transmissionsValue')}</dd></div>
          </dl>
        </div>
      </Section>
      <Section tone="surface">
        <h2 className="mb-8 text-2xl font-semibold">{t('howTitle')}</h2>
        <HowItWorks />
      </Section>
    </>
  );
}
