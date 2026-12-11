import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { PageHero, Section, SectionHeader } from '@/components/site/section';
import { VehicleCard, vehicleGridClass } from '@/components/site/vehicle-card';
import { PackageCard, FaqList } from '@/components/site/blocks';
import { Alert } from '@/components/ui/alert';
import { JsonLd, serviceJsonLd } from '@/components/site/json-ld';
import { StickyBookingCta } from '@/components/site/sticky-cta';
import { getFaqs, getPackages, getPublicServices, getPublicVehicles, nextAvailableForVehicles } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';
import { durationLabel } from '@/lib/units';
import { Breadcrumbs } from './breadcrumbs';
import { ServiceDetails } from './service-details';

export async function ServicePage({ serviceKey, locale }: { serviceKey: string; locale: Locale }) {
  const t = await getTranslations('servicePage');
  const tc = await getTranslations('common');
  const [settings, services, vehicles, next, packages, faqs] = await Promise.all([getSettings(), getPublicServices(), getPublicVehicles(), nextAvailableForVehicles(serviceKey), getPackages(), getFaqs()]);
  const service = services.find((s) => s.key === serviceKey);
  if (!service) notFound();
  const fromDuration = service.durations.find((duration) => duration.priceTetri === service.fromPriceTetri);
  const own = vehicles.filter((v) => v.serviceIds.includes(service.id));
  const pkgs = packages.filter((p) => p.service_id === service.id);
  const highlights = t.raw(`highlights.${serviceKey}`) as string[];
  return (
    <>
      <Breadcrumbs locale={locale} path={`/${service.slug}`} title={t18n(service.name, locale)} />
      <JsonLd data={{ '@context': 'https://schema.org', ...serviceJsonLd(service, locale, settings) }} />
      <PageHero eyebrow={service.locationKind === 'closed_course' ? t('closedCourse') : t('city')} title={serviceKey === 'stage1' || serviceKey === 'stage2' ? t(`titles.${serviceKey}`) : t18n(service.name, locale)} description={t18n(service.shortDescription, locale)}>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Button asChild variant="brand" size="lg">
            <Link href={`/booking?service=${service.id}`}>{tc('bookLesson')}</Link>
          </Button>
          {service.fromPriceTetri !== null && (
            <p className="text-sm text-muted-foreground">
              {tc('from')} <span className="font-semibold text-foreground tabular">{formatMoney(service.fromPriceTetri, locale)}</span> / {fromDuration ? durationLabel(service.unit, fromDuration.minutes, tc as never) : tc('lesson')}
            </p>
          )}
        </div>
      </PageHero>
      <Section>
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-2xl font-semibold">{t('aboutTitle')}</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">{t18n(service.description, locale)}</p>
            {Array.isArray(highlights) && (
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 text-[15px]">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> {h}
                  </li>
                ))}
              </ul>
            )}
            {service.isMockExam && (
              <Alert variant="warning" className="mt-8" title={t('mockDisclaimerTitle')}>
                {t('mockDisclaimer')}
              </Alert>
            )}
          </div>
          <div className="rounded-lg border border-border">
            <p className="border-b border-border px-5 py-4 font-semibold">{t('pricesTitle')}</p>
            <ul className="divide-y divide-border">
              {service.durations.map((d) => (
                <li key={d.id} className="flex items-center justify-between px-5 py-3.5 text-sm">
                  <span>{durationLabel(service.unit, d.minutes, tc as never)}</span>
                  <span className="font-semibold tabular">{formatMoney(d.priceTetri, locale)}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-border px-5 py-4">
              <p className="text-sm text-muted-foreground">{t('locationLabel')}</p>
              <p className="text-sm font-medium">{service.locations.map((l) => t18n(l.name, locale)).join(', ') || '—'}</p>
            </div>
          </div>
        </div>
      </Section>
      <ServiceDetails serviceKey={serviceKey} locale={locale} />
      <Section>
        <SectionHeader
          title={t('vehiclesTitle')}
          action={
            <Button asChild variant="link">
              <Link href="/vehicles">
                {tc('seeAll')} <ArrowRight />
              </Link>
            </Button>
          }
        />
        <div className={vehicleGridClass(own.length)}>
          {own.map((v) => (
            <VehicleCard key={v.id} vehicle={v} services={services} service={service} next={next[v.id] ?? null} locale={locale} />
          ))}
        </div>
      </Section>
      {pkgs.length > 0 && (
        <Section>
          <SectionHeader title={t('packagesTitle')} />
          <div className="grid gap-5 md:grid-cols-3">
            {pkgs.map((p) => (
              <PackageCard key={p.id} pkg={p} locale={locale} serviceName={t18n(service.name, locale)} />
            ))}
          </div>
        </Section>
      )}
      <Section tone={pkgs.length ? 'surface' : 'plain'}>
        <SectionHeader title={t('faqTitle')} />
        <FaqList items={faqs.slice(0, 4)} locale={locale} />
      </Section>
      <StickyBookingCta locale={locale} fromPriceTetri={service.fromPriceTetri} href={`/booking?service=${service.id}`} />
    </>
  );
}
