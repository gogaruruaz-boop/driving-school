import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { PageHero, Section } from '@/components/site/section';
import { Markdown } from '@/components/site/markdown';
import { GoogleProfileLinks, HowItWorks } from '@/components/site/blocks';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { Link } from '@/i18n/navigation';
import { getSettings } from '@/server/settings';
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
  const [content, vehicles, instructors, settings] = await Promise.all([isPreviewMode().then((pv) => getContent(['about.body'], pv)), getPublicVehicles(), getShowcaseInstructors(), getSettings()]);
  return (
    <>
      <Breadcrumbs locale={locale} path="/about" title={t('eyebrow')} />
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
        <div className="grid gap-10 lg:grid-cols-3">
          {['approach', 'choice', 'payment'].map((key) => <div key={key}><h2 className="text-2xl font-semibold">{t(`${key}Title`)}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t(`${key}Text`)}</p></div>)}
        </div>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2"><Link href="/vehicles" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('vehiclesLink')}</Link><Link href="/contacts" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('contactsLink')}</Link></div>
        <div className="mt-6"><GoogleProfileLinks settings={settings} /></div>
      </Section>
      <Section>
        <h2 className="mb-8 text-2xl font-semibold">{t('howTitle')}</h2>
        <HowItWorks />
      </Section>
    </>
  );
}
