import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { VehicleMedia } from '@/components/site/vehicle-media';
import { AvailabilityIndicator } from '@/components/site/availability-indicator';
import { InstructorCard } from '@/components/site/blocks';
import { Section, SectionHeader } from '@/components/site/section';
import { VehicleAvailability } from '@/components/booking/vehicle-availability';
import { StickyBookingCta } from '@/components/site/sticky-cta';
import { vehicleFromPrice } from '@/components/site/vehicle-card';
import { getShowcaseInstructors, getPublicServices, getPublicVehicles, nextAvailableForVehicles } from '@/server/catalog';
import { pageMetadata } from '@/lib/seo';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';
import { durationLabel } from '@/lib/units';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const v = (await getPublicVehicles()).find((x) => x.slug === slug);
  if (!v) return {};
  const tt = await getTranslations({ locale, namespace: 'transmission' });
  return pageMetadata(locale, `/vehicles/${slug}`, 'vehicle', { name: `${v.brand} ${v.model}`, code: v.code, transmission: tt(v.transmission) });
}

export default async function VehiclePage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('vehicles');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const [vehicles, services, instructors, next] = await Promise.all([getPublicVehicles(), getPublicServices(), getShowcaseInstructors(), nextAvailableForVehicles()]);
  const v = vehicles.find((x) => x.slug === slug);
  if (!v) notFound();
  const own = services.filter((s) => v.serviceIds.includes(s.id));
  const assigned = instructors.filter((i) => v.instructorIds.includes(i.id));
  const from = vehicleFromPrice(v, services);
  const fuel = v.fuelType ? t(`fuel.${v.fuelType}`) : null;
  const specs: [string, string][] = [
    [t('spec.brand'), v.brand],
    [t('spec.model'), v.model],
    [t('spec.year'), v.year ? String(v.year) : t('spec.notSpecified')],
    [t('spec.transmission'), tt(v.transmission)],
    ...(fuel ? ([[t('spec.fuel'), fuel]] as [string, string][]) : []),
    [t('spec.seats'), String(v.seats)],
    ...(t18n(v.color, locale) ? ([[t('spec.color'), t18n(v.color, locale)]] as [string, string][]) : []),
    ...(v.licensePlate ? ([[t('spec.plate'), v.licensePlate]] as [string, string][]) : []),
    [t('spec.code'), `#${v.code}`],
    ...v.specs.map((s) => [t18n(s.label, locale), t18n(s.value, locale)] as [string, string]),
  ];
  return (
    <>
      <div className="border-b border-border bg-surface">
        <div className="container-page grid gap-8 py-10 lg:grid-cols-[1.4fr_1fr] lg:items-center lg:py-14">
          <div className="grid gap-3">
            <VehicleMedia vehicle={v} locale={locale} priority className="aspect-[16/9] rounded-lg" sizes="(min-width: 1024px) 60vw, 100vw" />
            {v.photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {v.photos.slice(1, 5).map((p) => (
                  <img key={p.id} src={p.url} alt={t18n(p.alt, locale)} className="aspect-[4/3] w-full rounded-md object-cover" loading="lazy" />
                ))}
              </div>
            )}
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="dark">{tt(v.transmission)}</Badge>
              <Badge variant="outline">#{v.code}</Badge>
              {v.isDemo && <Badge variant="warning">{tc('demo')}</Badge>}
            </div>
            <h1 className="mt-4 text-[32px] leading-tight font-semibold sm:text-[40px]">
              {v.brand} {v.model}
            </h1>
            <p className="mt-2 text-muted-foreground">{v.year ? `${v.year} · ` : ''}{tt(v.transmission)}</p>
            <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">{t18n(v.description, locale)}</p>
            <div className="mt-6 flex items-end justify-between gap-4 border-y border-border py-4">
              <div>
                <p className="text-xs text-muted-foreground">{tc('from')}</p>
                <p className="text-2xl font-semibold tabular">{from !== null ? formatMoney(from, locale) : '—'}</p>
              </div>
              <AvailabilityIndicator start={v.bookable ? (next[v.id]?.start ?? null) : null} locale={locale} className="text-right [&>p:first-child]:justify-end" />
            </div>
            <Button asChild variant="brand" size="lg" className="mt-6 w-full sm:w-auto">
              <Link href={`/booking?vehicle=${v.id}&transmission=${v.transmission}`}>{t('bookThis')}</Link>
            </Button>
          </div>
        </div>
      </div>

      <Section>
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="mb-4 text-xl font-semibold">{t('specsTitle')}</h2>
            <dl className="divide-y divide-border rounded-lg border border-border">
              {specs.map(([k, val]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium">{val}</dd>
                </div>
              ))}
            </dl>
            <h2 className="mt-10 mb-4 text-xl font-semibold">{t('servicesTitle')}</h2>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {own.flatMap((s) =>
                s.durations
                  .filter((d) => !d.transmission || d.transmission === v.transmission)
                  .map((d) => (
                    <li key={d.id} className="flex justify-between gap-4 px-4 py-3 text-sm">
                      <span>
                        {t18n(s.name, locale)} · {durationLabel(s.unit, d.minutes, tc as never)}
                      </span>
                      <span className="font-semibold tabular">{formatMoney(d.priceTetri, locale)}</span>
                    </li>
                  )),
              )}
            </ul>
          </div>
          <div>
            <h2 className="mb-2 text-xl font-semibold">{t('availabilityTitle')}</h2>
            <p className="mb-6 text-sm text-muted-foreground">{t('availabilityText')}</p>
            {v.bookable && own.length ? (
              <VehicleAvailability
                vehicleId={v.id}
                transmission={v.transmission}
                services={own.map((s) => ({ id: s.id, name: t18n(s.name, locale), durations: s.durations.filter((d) => !d.transmission || d.transmission === v.transmission).map((d) => d.minutes) }))}
              />
            ) : (
              <p className="text-sm text-muted-foreground">{t('notBookable')}</p>
            )}
          </div>
        </div>
      </Section>

      {assigned.length > 0 && (
        <Section tone="surface">
          <SectionHeader title={t('instructorsTitle')} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {assigned.map((i) => (
              <InstructorCard key={i.id} instructor={i} locale={locale} vehicleLabels={[]} />
            ))}
          </div>
        </Section>
      )}
      <StickyBookingCta locale={locale} fromPriceTetri={from} />
    </>
  );
}
