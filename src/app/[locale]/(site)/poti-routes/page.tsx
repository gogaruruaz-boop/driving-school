import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/locales';
import { pageMetadata } from '@/lib/seo';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
import { getLocations, getPublicServices } from '@/server/catalog';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHero, Section } from '@/components/site/section';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  return pageMetadata((await params).locale, '/poti-routes', 'routes');
}

export default async function PotiRoutesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, services, locations, nav] = await Promise.all([getTranslations('routeGuide'), getPublicServices(), getLocations(), getTranslations('nav')]);
  const city = services.find((s) => s.key === 'stage2');
  const ground = services.find((s) => s.key === 'stage1');
  const meeting = locations.find((l) => l.kind === 'city');
  const prepare = t.raw('prepare') as string[];
  const checkedDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tbilisi' }).format(new Date('2026-12-11T12:00:00Z'));
  return (
    <>
      <Breadcrumbs locale={locale} path="/poti-routes" title={nav('routes')} />
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
          <div className="grid content-start gap-10">
            <div><h2 className="text-2xl font-semibold">{t('introTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('intro')}</p></div>
            <div><h2 className="text-2xl font-semibold">{t('choiceTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('choice')}</p></div>
            <div><h2 className="text-2xl font-semibold">{t('practiceTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('practice')}</p></div>
          </div>
          <aside className="self-start rounded-lg border border-border p-5 sm:p-6" aria-label={t('priceTitle')}>
            <h2 className="text-xl font-semibold">{t('priceTitle')}</h2>
            {city?.fromPriceTetri != null && <dl className="mt-4 divide-y divide-border">{[1, 2, 3, 4].map((count) => <div key={count} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3"><dt>{t('routes', { count })}</dt><dd className="font-medium tabular">{formatMoney(city.fromPriceTetri! * count, locale)}</dd></div>)}</dl>}
            {ground?.fromPriceTetri != null && <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t('groundPrice', { price: formatMoney(ground.fromPriceTetri, locale) })}</p>}
            <Button asChild variant="brand" className="mt-6 w-full"><Link href="/#choose">{t('cta')}</Link></Button>
          </aside>
        </div>
      </Section>
      <Section tone="surface">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div><h2 className="text-2xl font-semibold">{t('meetingTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('meeting')}</p>{meeting && <p className="mt-4 font-medium leading-relaxed">{t18n(meeting.address, locale)}</p>}<Link href="/contacts" className="mt-3 inline-flex min-h-11 items-center underline underline-offset-4">{nav('contacts')}</Link></div>
          <div><h2 className="text-2xl font-semibold">{t('prepareTitle')}</h2><ul className="mt-4 grid list-disc gap-3 pl-5 text-base leading-relaxed text-muted-foreground">{prepare.map((item) => <li key={item}>{item}</li>)}</ul><Link href="/vehicles" className="mt-3 inline-flex min-h-11 items-center underline underline-offset-4">{nav('vehicles')}</Link></div>
        </div>
      </Section>
      <Section>
        <div className="max-w-3xl">
          <h2 className="text-2xl font-semibold">{t('sourceTitle')}</h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('source', { date: checkedDate })}</p>
          <a href="https://www.sa.gov.ge/d/normativeacts?page=1" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('sourceLink')}</a>
          <p className="mt-4 border-l-2 border-border pl-4 text-sm leading-relaxed text-muted-foreground">{t('disclaimer')}</p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2"><Link href="/stage-2" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('cityLink')}</Link><Link href="/stage-1" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('groundLink')}</Link></div>
        </div>
      </Section>
    </>
  );
}
