import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { PageHero, Section, SectionHeader } from '@/components/site/section';
import { PackageCard, servicePath } from '@/components/site/blocks';
import { getPackages, getPublicServices } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
import { durationLabel } from '@/lib/units';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/pricing', 'pricing');
}

export default async function PricingPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pricing');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const [services, packages, settings] = await Promise.all([getPublicServices(), getPackages(), getSettings()]);
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        <SectionHeader title={t('individualTitle')} description={t('individualText')} />
        <ul className="grid gap-3 md:hidden">
          {services.flatMap((s) =>
            s.durations.map((d) => (
              <li key={d.id} className="rounded-lg border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <Link href={servicePath(s.key)} className="min-w-0 break-words font-medium hover:underline">
                    {t18n(s.name, locale)}
                  </Link>
                  <div className="shrink-0 text-right">
                    <p className="text-xs text-muted-foreground">{t('price')}</p>
                    <p className="whitespace-nowrap text-xl font-semibold tabular">{formatMoney(d.priceTetri, locale)}</p>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <dt className="min-w-0 break-words text-muted-foreground">{t('duration')}</dt>
                  <dd className="min-w-0 break-words text-right tabular">{durationLabel(s.unit, d.minutes, tc as never)}</dd>
                  <dt className="min-w-0 break-words text-muted-foreground">{t('transmission')}</dt>
                  <dd className="min-w-0 break-words text-right">{d.transmission ? tt(d.transmission) : t('both')}</dd>
                </dl>
              </li>
            )),
          )}
        </ul>
        <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface/60 text-left text-xs text-muted-foreground">
                <th className="px-5 py-3 font-medium">{t('lessonType')}</th>
                <th className="px-5 py-3 font-medium">{t('duration')}</th>
                <th className="px-5 py-3 font-medium">{t('transmission')}</th>
                <th className="px-5 py-3 text-right font-medium">{t('price')}</th>
              </tr>
            </thead>
            <tbody>
              {services.flatMap((s) =>
                s.durations.map((d, i) => (
                  <tr key={d.id} className="border-b border-border last:border-0">
                    <td className="px-5 py-3.5">{i === 0 ? <Link href={servicePath(s.key)} className="font-medium hover:underline">{t18n(s.name, locale)}</Link> : null}</td>
                    <td className="px-5 py-3.5 tabular">{durationLabel(s.unit, d.minutes, tc as never)}</td>
                    <td className="px-5 py-3.5 text-muted-foreground">{d.transmission ? tt(d.transmission) : t('both')}</td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular">{formatMoney(d.priceTetri, locale)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{t('transparent', { hours: settings.booking.cancellationNoticeHours })}</p>
      </Section>
      {packages.length > 0 && (
        <Section tone="surface">
          <SectionHeader title={t('packagesTitle')} description={t('packagesText')} />
          <div className="grid gap-5 md:grid-cols-3">
            {packages.map((p) => (
              <PackageCard key={p.id} pkg={p} locale={locale} serviceName={t18n(services.find((s) => s.id === p.service_id)?.name, locale)} />
            ))}
          </div>
        </Section>
      )}
      <Section>
        <div className="flex flex-col items-start gap-4 rounded-lg bg-graphite p-8 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xl font-semibold">{t('ctaTitle')}</p>
            <p className="mt-1 text-sm text-white/70">{t('ctaText')}</p>
          </div>
          <Button asChild variant="brand" size="lg">
            <Link href="/booking">{tc('bookLesson')}</Link>
          </Button>
        </div>
      </Section>
    </>
  );
}
