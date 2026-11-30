import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Section, SectionHeader } from '@/components/site/section';
import { BookingSearchBar } from '@/components/site/search-bar';
import { VehicleCard } from '@/components/site/vehicle-card';
import { VehicleRender } from '@/components/site/vehicle-render';
import { shortServiceName } from '@/components/site/vehicle-card';
import { ContactBlock, FaqList, HowItWorks, InstructorCard, LocationsList, PackageCard, ReviewsBlock, ServiceCard } from '@/components/site/blocks';
import { StickyBookingCta } from '@/components/site/sticky-cta';
import { JsonLd, localBusinessJsonLd } from '@/components/site/json-ld';
import {
  earliestByTransmission,
  getContent,
  getFaqs,
  getLocations,
  getPackages,
  getPublicInstructors,
  getPublicServices,
  getPublicVehicles,
  getPublishedReviews,
  nextAvailableForVehicles,
} from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { isPreviewMode } from '@/server/content';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
import { formatMoney } from '@/lib/money';
import { addDays, formatDate, formatTime, formatWeekday, toLocalDate, toLocalTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '', 'home');
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const tn = await getTranslations('nav');
  const [settings, content, services, vehicles, next, earliest, packages, instructors, reviews, faqs, locations] = await Promise.all([
    getSettings(),
    isPreviewMode().then((pv) => getContent(['home.hero.title', 'home.hero.subtitle'], pv)),
    getPublicServices(),
    getPublicVehicles(),
    nextAvailableForVehicles(),
    earliestByTransmission(),
    getPackages(),
    getPublicInstructors(),
    getPublishedReviews(4),
    getFaqs(),
    getLocations(),
  ]);
  const today = toLocalDate(Date.now());
  const heroVehicle = vehicles.find((v) => v.transmission === 'automatic') ?? vehicles[0];
  const fromPrice = services.length ? Math.min(...services.map((s) => s.fromPriceTetri ?? Infinity)) : null;
  const vehicleLabel = (id: string) => {
    const v = vehicles.find((x) => x.id === id);
    return v ? `${v.model} #${v.code}` : '';
  };

  return (
    <>
      <JsonLd data={localBusinessJsonLd(settings, locale, services)} />

      {/* 2. Hero */}
      <section className="relative overflow-hidden bg-surface">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(180deg,transparent,rgb(0_0_0/0.025))]" />
        <div className="container-page relative grid items-center gap-10 pt-10 pb-28 sm:pt-14 lg:grid-cols-[1fr_1.1fr] lg:gap-6 lg:pt-20 lg:pb-36">
          <div className="max-w-xl">
            <p className="eyebrow">{t('hero.eyebrow')}</p>
            <h1 className="mt-4 text-[26px] leading-[1.15] font-semibold [overflow-wrap:break-word] min-[375px]:text-[30px] sm:text-[38px] lg:text-[42px] xl:text-[46px]">
              {t18n(content['home.hero.title'], locale) || t('hero.fallbackTitle')}
            </h1>
            <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">{t18n(content['home.hero.subtitle'], locale)}</p>
            <ul className="mt-7 grid gap-x-6 gap-y-2.5 text-[14px] sm:grid-cols-2">
              {(['realtime', 'choose', 'guest', 'cancel'] as const).map((k) => (
                <li key={k} className="flex items-start gap-2">
                  <Check className="mt-1 size-4 shrink-0 text-brand" aria-hidden />
                  {t(`hero.points.${k}`, { hours: settings.booking.cancellationNoticeHours })}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            {settings.brand.heroMediaId ? (
              <img src={`/api/media/${settings.brand.heroMediaId}`} alt="" className="aspect-[16/10] w-full rounded-lg object-cover shadow-lg" fetchPriority="high" />
            ) : (
              heroVehicle && (
                <div className="relative">
                  <div aria-hidden className="absolute inset-x-[8%] bottom-[6%] h-[18%] rounded-[50%] bg-black/10 blur-2xl" />
                  <VehicleRender shape={heroVehicle.renderShape} color={heroVehicle.colorHex} title={`${heroVehicle.brand} ${heroVehicle.model}`} className="relative w-full" />
                </div>
              )
            )}
            <ul className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-end">
              {vehicles.map((v) => (
                <li key={v.id}>
                  <Link href={`/vehicles/${v.slug}`} className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] transition-colors hover:border-foreground/40">
                    <span className="tabular text-muted-foreground">#{v.code}</span>
                    <span className="font-medium">
                      {v.brand} {v.model}
                    </span>
                    <span className="text-muted-foreground">· {tt(v.transmission)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Booking search bar */}
      <div className="container-page relative z-10 -mt-16 lg:-mt-20">
        <BookingSearchBar
          services={services.map((s) => ({ id: s.id, label: shortServiceName(s.key, t18n(s.name, locale), tn) }))}
          minDate={today}
          maxDate={addDays(today, settings.booking.maxAdvanceDays)}
        />
      </div>

      {/* 4. Vehicles */}
      <Section id="fleet">
        <SectionHeader
          eyebrow={t('fleet.eyebrow')}
          title={t('fleet.title')}
          description={t('fleet.description')}
          action={
            <Button asChild variant="link">
              <Link href="/vehicles">
                {tc('seeAll')} <ArrowRight />
              </Link>
            </Button>
          }
        />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v, i) => (
            <VehicleCard key={v.id} vehicle={v} services={services} next={next[v.id] ?? null} locale={locale} priority={i === 0} />
          ))}
        </div>
      </Section>

      {/* 5. Earliest available lesson */}
      <section aria-labelledby="earliest-title" className="pb-4">
        <div className="container-page">
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-[1.2fr_1fr_1fr]">
            <div className="bg-graphite p-6 text-white sm:p-7">
              <p className="text-xs font-medium tracking-wide text-white/60">{t('earliest.eyebrow')}</p>
              <h2 id="earliest-title" className="mt-2 text-xl font-semibold">
                {t('earliest.title')}
              </h2>
              <p className="mt-2 text-sm text-white/70">{t('earliest.text')}</p>
            </div>
            {(['manual', 'automatic'] as const).map((tr) => {
              const slot = earliest[tr];
              const svc = slot ? services.find((s) => s.id === slot.serviceId) : null;
              return (
                <div key={tr} className="flex flex-col justify-between gap-4 bg-background p-6 sm:p-7">
                  <div>
                    <p className="text-sm text-muted-foreground">{tt(tr)}</p>
                    {slot ? (
                      <>
                        <p className="mt-1 text-lg font-semibold tabular">
                          {toLocalDate(Date.parse(slot.start)) === today ? tc('today') : `${formatWeekday(toLocalDate(Date.parse(slot.start)), locale)}, ${formatDate(slot.start, locale, 'short')}`} ·{' '}
                          {formatTime(slot.start, locale)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {svc ? t18n(svc.name, locale) : ''} · {slot.durationMinutes} {tc('min')}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">{t('earliest.none')}</p>
                    )}
                  </div>
                  {slot && (
                    <Button asChild variant="outline" size="sm" className="w-fit">
                      <Link
                        href={`/booking?transmission=${tr}&service=${slot.serviceId}&duration=${slot.durationMinutes}&date=${toLocalDate(Date.parse(slot.start))}&time=${toLocalTime(Date.parse(slot.start))}`}
                      >
                        {t('earliest.book')} <ArrowRight />
                      </Link>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Services */}
      <Section id="services">
        <SectionHeader eyebrow={t('services.eyebrow')} title={t('services.title')} description={t('services.description')} />
        <div className="grid gap-5 md:grid-cols-3">
          {services.map((s, i) => (
            <ServiceCard key={s.id} service={s} index={i} locale={locale} />
          ))}
        </div>
      </Section>

      {/* 7. Packages */}
      {packages.length > 0 && (
        <Section tone="surface" id="packages">
          <SectionHeader
            eyebrow={t('packages.eyebrow')}
            title={t('packages.title')}
            description={t('packages.description')}
            action={
              <Button asChild variant="link">
                <Link href="/packages">
                  {tc('seeAll')} <ArrowRight />
                </Link>
              </Button>
            }
          />
          <div className="grid gap-5 md:grid-cols-3">
            {packages.slice(0, 3).map((p) => (
              <PackageCard key={p.id} pkg={p} locale={locale} serviceName={t18n(services.find((s) => s.id === p.service_id)?.name, locale)} />
            ))}
          </div>
        </Section>
      )}

      {/* 8. Instructors */}
      {instructors.length > 0 && (
        <Section id="instructors">
          <SectionHeader
            eyebrow={t('instructors.eyebrow')}
            title={t('instructors.title')}
            description={t('instructors.description')}
            action={
              <Button asChild variant="link">
                <Link href="/instructors">
                  {tc('seeAll')} <ArrowRight />
                </Link>
              </Button>
            }
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {instructors.slice(0, 3).map((i) => (
              <InstructorCard key={i.id} instructor={i} locale={locale} vehicleLabels={i.vehicleIds.map(vehicleLabel).filter(Boolean)} />
            ))}
          </div>
        </Section>
      )}

      {/* 9. How booking works */}
      <Section tone="surface" id="how">
        <SectionHeader eyebrow={t('how.eyebrow')} title={t('how.title')} />
        <HowItWorks />
      </Section>

      {/* 10. Verified reviews */}
      {settings.site.showReviews && (
        <Section id="reviews">
          <SectionHeader eyebrow={t('reviews.eyebrow')} title={t('reviews.title')} />
          <ReviewsBlock data={reviews} locale={locale} />
        </Section>
      )}

      {/* 11. FAQ */}
      <Section tone="surface" id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <SectionHeader
            eyebrow={t('faq.eyebrow')}
            title={t('faq.title')}
            action={
              <Button asChild variant="link">
                <Link href="/faq">
                  {tc('seeAll')} <ArrowRight />
                </Link>
              </Button>
            }
            className="lg:flex-col lg:items-start lg:justify-start"
          />
          <FaqList items={faqs.slice(0, 5)} locale={locale} />
        </div>
      </Section>

      {/* 12. Training locations */}
      <Section id="locations">
        <SectionHeader eyebrow={t('locations.eyebrow')} title={t('locations.title')} />
        <LocationsList locations={locations} locale={locale} />
      </Section>

      {/* 13. Contact */}
      <Section tone="surface" id="contact">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <SectionHeader eyebrow={t('contact.eyebrow')} title={t('contact.title')} className="mb-6" />
            <Button asChild variant="brand" size="lg">
              <Link href="/booking">{tc('bookLesson')}</Link>
            </Button>
            {fromPrice !== null && Number.isFinite(fromPrice) && <p className="mt-3 text-sm text-muted-foreground">{t('contact.fromPrice', { price: formatMoney(fromPrice, locale) })}</p>}
          </div>
          <ContactBlock settings={settings} locale={locale} />
        </div>
      </Section>

      <StickyBookingCta locale={locale} fromPriceTetri={fromPrice !== null && Number.isFinite(fromPrice) ? fromPrice : null} />
    </>
  );
}
