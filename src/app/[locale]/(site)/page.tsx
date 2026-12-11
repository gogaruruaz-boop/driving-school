import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Section, SectionHeader } from '@/components/site/section';
import { VehicleMedia } from '@/components/site/vehicle-media';
import { WhatsAppIcon } from '@/components/site/brand-icons';
import { PotiRoute } from '@/components/site/poti-route';
import { ContactBlock, FaqList, GoogleProfileLinks, ReviewsBlock } from '@/components/site/blocks';
import { QuickChooser, type ChooserService } from '@/components/site/quick-chooser';
import { JsonLd, localBusinessJsonLd, webSiteJsonLd } from '@/components/site/json-ld';
import { getContent, getFaqs, getBusinessHours, getPackages, getPublicServices, getPublicVehicles, getLocations, getPublishedReviews, type PublicService } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { isPreviewMode } from '@/server/content';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
import { formatMoney } from '@/lib/money';
import { durationLabel } from '@/lib/units';
import { whatsappLink } from '@/lib/contact-links';
import { isLocale, type Locale } from '@/lib/locales';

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
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tg = await getTranslations('routeGuide');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const tl = await getTranslations('locations');
  const tmeta = await getTranslations('meta');
  const [settings, content, allServices, vehicles, packages, faqs, hours, locations, reviews] = await Promise.all([
    getSettings(),
    isPreviewMode().then((preview) => getContent(['home.hero.title', 'home.hero.subtitle'], preview)),
    getPublicServices(), getPublicVehicles(), getPackages(), getFaqs(), getBusinessHours(), getLocations(), getPublishedReviews(4),
  ]);
  const services = allServices.filter((service) => !service.isMockExam && service.durations.length > 0);
  const groundService = services.find((service) => service.locationKind === 'closed_course');
  const cityService = services.find((service) => service.locationKind === 'city');
  const lessonServices = [groundService, cityService].filter((service): service is PublicService => !!service);
  const transmissions = (['manual', 'automatic'] as const).filter((transmission) => vehicles.some((vehicle) => vehicle.transmission === transmission && vehicle.bookable));
  const chooserPackages = packages
    .filter((pkg) => pkg.service_id && lessonServices.some((service) => service.id === pkg.service_id))
    .map((pkg) => ({ id: pkg.id, name: t18n(pkg.name, locale), serviceId: pkg.service_id!, transmission: pkg.transmission, lessons: pkg.lessons_count, priceTetri: pkg.price_tetri }));
  const cityBundle = cityService ? packages.find((pkg) => pkg.service_id === cityService.id && pkg.unit === 'route' && !pkg.transmission) : undefined;
  const title = t18n(content['home.hero.title'], locale) || t('hero.fallbackTitle');
  const subtitle = t18n(content['home.hero.subtitle'], locale) || t('refresh.subtitle');
  const whatsapp = whatsappLink(settings.contact.whatsapp, t('refresh.message'));
  const brandName = t18n(settings.brand.name, locale);

  return (
    <div className="site-home">
      <JsonLd data={localBusinessJsonLd(settings, locale, services, hours, [tmeta('alternateName')])} />
      <JsonLd data={webSiteJsonLd(settings, locale)} />
      <section id="start" className="home-intro">
        <div className="container-page home-hero-grid">
          <div className="hero-poster">
            <p className="hero-eyebrow">{t('road.location')}</p>
            <h1 className="home-title">{title}</h1>
            <p className="home-description">{subtitle}</p>
            <PotiRoute className="road-curve" />
          </div>
          <div className="hero-offer">
            {lessonServices.length > 0 && (
              <dl data-home-prices className="home-prices">
                {lessonServices.map((service) => {
                  const duration = lowestDuration(service)!;
                  const varied = service.durations.some((item) => item.priceTetri !== duration.priceTetri);
                  return (
                    <div key={service.id}>
                      <dt>{t18n(service.name, locale)}</dt>
                      <dd className="text-right">
                        {varied && <span className="mr-1 text-xs text-muted-foreground">{tc('from')}</span>}
                        <span className="home-price whitespace-nowrap tabular">{formatMoney(duration.priceTetri, locale)}</span>
                        <span className="home-price-unit">{t('refresh.perUnit', { unit: durationLabel(service.unit, duration.minutes, tc as never) })}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
            {cityBundle && <p className="mt-3 text-xs text-muted-foreground">{t('refresh.cityBundle', { count: cityBundle.lessons_count, price: formatMoney(cityBundle.price_tetri, locale) })}</p>}
            <div className="hero-actions">
              {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="hero-primary whatsapp-button"><WhatsAppIcon />{t('refresh.whatsapp')}</a>}
              <p className="mt-3 text-center text-xs text-muted-foreground">{t('refresh.payment')}</p>
              <Link href="/booking" className="home-text-link mt-1 justify-center">{t('refresh.calendar')}<ArrowUpRight className="size-3.5" aria-hidden /></Link>
            </div>
          </div>
        </div>
      </section>

      <Section id="choose" className="home-section home-choose scroll-mt-2">
        <div className="grid gap-7 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div>
            <SectionHeader title={t('road.chooseTitle')} />
            <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground">{t('road.chooseText')}</p>
          </div>
          <div>
            <QuickChooser
              transmissions={transmissions.length ? [...transmissions] : ['manual', 'automatic']}
              ground={toChooserService(groundService, locale)}
              city={toChooserService(cityService, locale)}
              packages={chooserPackages}
              contacts={{ whatsapp: settings.contact.whatsapp, phone: settings.contact.phone }}
              demo={settings.site.demoMode}
            />
          </div>
        </div>
      </Section>

      {lessonServices.length > 0 && (
        <Section id="lessons" className="home-section scroll-mt-2">
          <SectionHeader title={t('refresh.lessonsTitle')} />
          <div className="lesson-list">
            {lessonServices.map((service, index) => {
              const isCity = service.locationKind === 'city';
              const location = locations.find((place) => service.locations.some((linked) => linked.id === place.id)) ?? locations.find((place) => place.kind === service.locationKind);
              return (
                <article key={service.id} className="lesson-row">
                  <div className="flex items-baseline gap-4">
                    <span className="text-xs text-muted-foreground tabular" aria-hidden>{String(index + 1).padStart(2, '0')}</span>
                    <h3>{t18n(service.name, locale)}</h3>
                  </div>
                  <div>
                    <p className="text-[15px] leading-relaxed text-muted-foreground">{t18n(service.shortDescription, locale)}</p>
                    {location && t18n(location.address, locale) && <p className="mt-3 text-[13px] leading-relaxed">{t18n(location.address, locale)}</p>}
                    <div className="mt-3 flex flex-wrap gap-x-6">
                      {location?.map_url && <a href={location.map_url} target="_blank" rel="noopener noreferrer" className="home-text-link">{tl('openMap')}<ArrowUpRight className="size-3.5" aria-hidden /></a>}
                      <Link href={isCity ? '/stage-2' : '/stage-1'} className="home-text-link">{t('refresh.details')}<ArrowUpRight className="size-3.5" aria-hidden /></Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </Section>
      )}

      {vehicles.length > 0 && (
        <Section id="fleet" className="home-section scroll-mt-2">
          <SectionHeader title={t('simple.cars.title')} />
          <ul className="grid border-t border-border md:grid-cols-2 md:gap-x-10">
            {vehicles.map((vehicle) => (
              <li key={vehicle.id} className="border-b border-border">
                <Link href={'/vehicles/' + vehicle.slug} className="fleet-row group">
                  <VehicleMedia vehicle={vehicle} locale={locale} className="fleet-image" sizes="(min-width: 768px) 200px, 128px" priority={false} />
                  <div className="min-w-0 py-4">
                    <p className="text-base font-medium">{vehicle.brand} {vehicle.model}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{vehicle.year} · {tt(vehicle.transmission)}</p>
                  </div>
                  <ArrowUpRight className="ml-auto size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {settings.site.showReviews && reviews.count > 0 && <Section className="home-section"><SectionHeader title={t('refresh.reviewsTitle')} /><ReviewsBlock data={reviews} locale={locale} /></Section>}
      {faqs.length > 0 && (
        <Section id="faq" className="home-section">
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <SectionHeader title={t('faq.title')} className="mb-0" />
            <FaqList items={faqs.slice(0, 4)} locale={locale} />
          </div>
        </Section>
      )}
      <Section className="home-section">
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <SectionHeader title={t('seo.title')} className="mb-0" />
          <div className="grid max-w-2xl gap-3 text-[15px] leading-relaxed text-muted-foreground">
            <p>{t('seo.text', { name: brandName })}</p>
            <p lang="ka-Latn">{t('seo.latin', { name: brandName })}</p>
            <Link href="/poti-routes" className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">{tg('title')}</Link>
          </div>
        </div>
      </Section>
      <Section id="contact" className="home-section scroll-mt-2">
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <SectionHeader title={t('refresh.contactTitle')} className="mb-0" />
          <div className="grid gap-5"><ContactBlock settings={settings} locale={locale} /><GoogleProfileLinks settings={settings} /></div>
        </div>
      </Section>
    </div>
  );
}
