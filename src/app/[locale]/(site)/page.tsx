import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowRight, ArrowUpRight, Banknote, Building2, CalendarDays, Check, MapPin, TrafficCone } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Section, SectionHeader } from '@/components/site/section';
import { VehicleMedia } from '@/components/site/vehicle-media';
import { vehicleGridClass } from '@/components/site/vehicle-card';
import { ContactBlock, FaqList, ReviewsBlock } from '@/components/site/blocks';
import { WhatsAppIcon } from '@/components/site/brand-icons';
import { QuickChooser, type ChooserService } from '@/components/site/quick-chooser';
import { JsonLd, localBusinessJsonLd } from '@/components/site/json-ld';
import { getContent, getFaqs, getBusinessHours, getPackages, getPublicServices, getPublicVehicles, getLocations, getPublishedReviews, type PublicService } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { isPreviewMode } from '@/server/content';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
import { formatMoney } from '@/lib/money';
import { durationLabel } from '@/lib/units';
import { whatsappLink } from '@/lib/contact-links';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '', 'home');
}

function toChooserService(service: PublicService | undefined, locale: Locale): ChooserService | null {
  if (!service?.durations.length) return null;
  return {
    id: service.id,
    name: t18n(service.name, locale),
    unit: service.unit,
    prices: service.durations.map((duration) => ({ transmission: duration.transmission, priceTetri: duration.priceTetri })),
  };
}

function lowestDuration(service: PublicService) {
  return service.durations.reduce<PublicService['durations'][number] | null>(
    (lowest, duration) => !lowest || duration.priceTetri < lowest.priceTetri ? duration : lowest,
    null,
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const tl = await getTranslations('locations');
  const [settings, content, allServices, vehicles, packages, faqs, hours, locations, reviews] = await Promise.all([
    getSettings(),
    isPreviewMode().then((preview) => getContent(['home.hero.title', 'home.hero.subtitle'], preview)),
    getPublicServices(),
    getPublicVehicles(),
    getPackages(),
    getFaqs(),
    getBusinessHours(),
    getLocations(),
    getPublishedReviews(4),
  ]);

  const services = allServices.filter((service) => !service.isMockExam && service.durations.length > 0);
  const groundService = services.find((service) => service.locationKind === 'closed_course');
  const cityService = services.find((service) => service.locationKind === 'city');
  const ground = toChooserService(groundService, locale);
  const city = toChooserService(cityService, locale);
  const lessonServices = [groundService, cityService].filter((service): service is PublicService => !!service);
  const transmissions = (['manual', 'automatic'] as const).filter((transmission) => vehicles.some((vehicle) => vehicle.transmission === transmission && vehicle.bookable));
  const chooserPackages = packages
    .filter((pkg) => pkg.service_id && lessonServices.some((service) => service.id === pkg.service_id))
    .map((pkg) => ({ id: pkg.id, name: t18n(pkg.name, locale), serviceId: pkg.service_id!, transmission: pkg.transmission, lessons: pkg.lessons_count, priceTetri: pkg.price_tetri }));
  const cityBundle = cityService
    ? packages.find((pkg) => pkg.service_id === cityService.id && pkg.unit === 'route' && !pkg.transmission)
    : undefined;
  const title = t18n(content['home.hero.title'], locale) || t('hero.fallbackTitle');
  const subtitle = t18n(content['home.hero.subtitle'], locale) || t('refresh.subtitle');
  const whatsapp = settings.contact.whatsapp ? whatsappLink(settings.contact.whatsapp, t('refresh.message')) : null;
  const primaryHref = whatsapp || (settings.contact.phone ? 'tel:' + settings.contact.phone.replace(/\s/g, '') : '#choose');
  const processSteps = [
    { key: 'choose', title: t('refresh.process.choose.title'), text: t('refresh.process.choose.text') },
    { key: 'time', title: t('refresh.process.time.title'), text: t('refresh.process.time.text') },
    { key: 'lesson', title: t('refresh.process.lesson.title'), text: t('refresh.process.lesson.text') },
    { key: 'pay', title: t('refresh.process.pay.title'), text: t('refresh.process.pay.text') },
  ];

  return (
    <>
      <JsonLd data={localBusinessJsonLd(settings, locale, services, hours)} />

      <section id="start" className="border-b border-border bg-surface">
        <div className="container-page grid gap-10 py-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,510px)] lg:items-center lg:gap-14 lg:py-16">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-brand">
              <span className="size-2 rounded-full bg-brand" aria-hidden />
              {t('refresh.eyebrow')}
            </p>
            <h1 className="max-w-2xl text-[30px] leading-[1.15] font-semibold [overflow-wrap:break-word] sm:text-[42px] xl:text-[48px]">
              {title}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{subtitle}</p>

            {lessonServices.length > 0 && (
              <dl data-home-prices className="mt-6 grid grid-cols-2 gap-3">
                {lessonServices.map((service) => {
                  const duration = lowestDuration(service)!;
                  const varied = service.durations.some((item) => item.priceTetri !== duration.priceTetri);
                  return (
                    <div key={service.id} className="min-w-0 rounded-lg border border-border bg-background p-4">
                      <dt className="text-sm font-medium text-muted-foreground">{t18n(service.name, locale)}</dt>
                      <dd className="mt-2">
                        {varied && <span className="mr-1 text-sm text-muted-foreground">{tc('from')}</span>}
                        <span className="whitespace-nowrap text-[30px] leading-none font-semibold tabular sm:text-[34px]">{formatMoney(duration.priceTetri, locale)}</span>
                        <span className="mt-2 block text-sm text-muted-foreground">{t('refresh.perUnit', { unit: durationLabel(service.unit, duration.minutes, tc as never) })}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}

            {cityBundle && (
              <p className="mt-3 text-sm text-muted-foreground">
                {t('refresh.cityBundle', { count: cityBundle.lessons_count, price: formatMoney(cityBundle.price_tetri, locale) })}
              </p>
            )}
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <Banknote className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t('refresh.payment')}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="brand" size="lg" className="w-full sm:w-auto">
                <a href={primaryHref} {...(whatsapp ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  {whatsapp && <WhatsAppIcon />}
                  {whatsapp ? t('refresh.whatsapp') : settings.contact.phone ? t('refresh.call') : t('refresh.pickLesson')}
                </a>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                <Link href="/booking"><CalendarDays />{t('refresh.calendar')}</Link>
              </Button>
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Check className="size-4 shrink-0 text-success" aria-hidden />{t('refresh.noAccount')}
            </p>
          </div>

          <div id="choose" className="scroll-mt-24">
            <QuickChooser
              transmissions={transmissions.length ? [...transmissions] : ['manual', 'automatic']}
              ground={ground}
              city={city}
              packages={chooserPackages}
              contacts={{ whatsapp: settings.contact.whatsapp, phone: settings.contact.phone }}
              demo={settings.site.demoMode}
            />
          </div>
        </div>
      </section>

      {lessonServices.length > 0 && (
        <Section id="lessons" className="scroll-mt-24">
          <SectionHeader eyebrow={t('refresh.lessonsEyebrow')} title={t('refresh.lessonsTitle')} description={t('refresh.lessonsText')} />
          <div className="grid gap-5 md:grid-cols-2">
            {lessonServices.map((service) => {
              const isCity = service.locationKind === 'city';
              const Icon = isCity ? Building2 : TrafficCone;
              const location = locations.find((place) => service.locations.some((linked) => linked.id === place.id)) ?? locations.find((place) => place.kind === service.locationKind);
              const duration = lowestDuration(service)!;
              return (
                <article key={service.id} className="flex h-full flex-col rounded-xl border border-border bg-background p-5 sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Icon className="size-5" aria-hidden /></span>
                    <p className="text-right text-lg font-semibold tabular">
                      {service.durations.some((item) => item.priceTetri !== duration.priceTetri) && <span className="mr-1 text-sm font-normal text-muted-foreground">{tc('from')}</span>}
                      {formatMoney(duration.priceTetri, locale)}
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">{t('refresh.perUnit', { unit: durationLabel(service.unit, duration.minutes, tc as never) })}</span>
                    </p>
                  </div>
                  <h3 className="mt-5 text-2xl font-semibold">{t18n(service.name, locale)}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{t18n(service.shortDescription, locale)}</p>
                  {isCity && cityBundle && <p className="mt-4 w-fit rounded-md bg-surface px-3 py-2 text-sm font-medium">{t('refresh.cityBundle', { count: cityBundle.lessons_count, price: formatMoney(cityBundle.price_tetri, locale) })}</p>}
                  {location && t18n(location.address, locale) && (
                    <div className="mt-5 border-t border-border pt-5">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">{isCity ? t('refresh.cityMeeting') : t('refresh.groundMeeting')}</p>
                      <div className="flex gap-2 text-sm leading-relaxed"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><p>{t18n(location.address, locale)}</p></div>
                      {location.map_url && <a href={location.map_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline">{tl('openMap')}<ArrowUpRight className="size-4" aria-hidden /></a>}
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-3 pt-6">
                    <Link href={'/booking?service=' + service.id} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand-hover"><CalendarDays className="size-4" aria-hidden />{t('refresh.calendar')}</Link>
                    <Link href={isCity ? '/stage-2' : '/stage-1'} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium hover:underline">{t('refresh.details')}<ArrowRight className="size-4" aria-hidden /></Link>
                  </div>
                </article>
              );
            })}
          </div>
        </Section>
      )}

      <Section tone="surface">
        <SectionHeader title={t('refresh.processTitle')} description={t('refresh.processText')} />
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {processSteps.map((step, index) => (
            <li key={step.key} className="min-w-0">
              <span className="mb-4 inline-flex size-9 items-center justify-center rounded-full border border-border-strong bg-background text-sm font-semibold tabular" aria-hidden>{index + 1}</span>
              <h3 className="text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      {vehicles.length > 0 && (
        <Section id="fleet" className="scroll-mt-24">
          <SectionHeader eyebrow={t('simple.cars.eyebrow')} title={t('simple.cars.title')} description={t('refresh.carsText')} />
          <ul className={vehicleGridClass(vehicles.length)}>
            {vehicles.map((vehicle) => (
              <li key={vehicle.id}>
                <Link href={'/vehicles/' + vehicle.slug} className="group block overflow-hidden rounded-xl border border-border bg-background transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-md">
                  <VehicleMedia vehicle={vehicle} locale={locale} className="aspect-[16/10]" priority={false} />
                  <div className="flex items-center justify-between gap-3 border-t border-border p-4 sm:p-5">
                    <div className="min-w-0">
                      <p className="font-semibold">{vehicle.brand} {vehicle.model}</p>
                      {vehicle.year && <p className="mt-1 text-sm text-muted-foreground">{vehicle.year}</p>}
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-medium text-brand">{tt(vehicle.transmission)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {reviews.count > 0 && (
        <Section tone="surface">
          <SectionHeader title={t('refresh.reviewsTitle')} />
          <ReviewsBlock data={reviews} locale={locale} />
        </Section>
      )}

      {faqs.length > 0 && (
        <Section tone={reviews.count > 0 ? 'plain' : 'surface'} id="faq">
          <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
            <SectionHeader eyebrow={t('faq.eyebrow')} title={t('faq.title')} description={t('refresh.faqText')} className="mb-0 lg:flex-col lg:items-start" />
            <FaqList items={faqs.slice(0, 4)} locale={locale} />
          </div>
        </Section>
      )}

      <Section id="contact" className="scroll-mt-24">
        <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <SectionHeader eyebrow={t('contact.eyebrow')} title={t('refresh.contactTitle')} description={t('refresh.contactText')} className="mb-0" />
          <ContactBlock settings={settings} locale={locale} />
        </div>
      </Section>
    </>
  );
}
