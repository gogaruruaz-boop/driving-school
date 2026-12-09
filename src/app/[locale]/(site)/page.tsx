import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Section, SectionHeader } from '@/components/site/section';
import { VehicleMedia } from '@/components/site/vehicle-media';
import { vehicleGridClass } from '@/components/site/vehicle-card';
import { ContactBlock, FaqList } from '@/components/site/blocks';
import { QuickChooser, type ChooserService } from '@/components/site/quick-chooser';
import { JsonLd, localBusinessJsonLd } from '@/components/site/json-ld';
import { getContent, getFaqs, getBusinessHours, getPackages, getPublicServices, getPublicVehicles, type PublicService } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { isPreviewMode } from '@/server/content';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '', 'home');
}

function toChooserService(s: PublicService | undefined, locale: Locale): ChooserService | null {
  if (!s || !s.durations.length) return null;
  return { id: s.id, name: t18n(s.name, locale), unit: s.unit, prices: s.durations.map((d) => ({ transmission: d.transmission, priceTetri: d.priceTetri })) };
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const [settings, content, services, vehicles, packages, faqs, hours] = await Promise.all([
    getSettings(),
    isPreviewMode().then((pv) => getContent(['home.hero.title', 'home.hero.subtitle'], pv)),
    getPublicServices(),
    getPublicVehicles(),
    getPackages(),
    getFaqs(),
    getBusinessHours(),
  ]);

  const ground = toChooserService(services.find((s) => s.locationKind === 'closed_course' && !s.isMockExam), locale);
  const city = toChooserService(services.find((s) => s.locationKind === 'city' && !s.isMockExam), locale);
  const transmissions = (['manual', 'automatic'] as const).filter((tr) => vehicles.some((v) => v.transmission === tr && v.bookable));
  const chooserPackages = packages
    .filter((p) => p.service_id && (p.service_id === ground?.id || p.service_id === city?.id))
    .map((p) => ({ id: p.id, name: t18n(p.name, locale), serviceId: p.service_id!, transmission: p.transmission, lessons: p.lessons_count, priceTetri: p.price_tetri }));
  const title = t18n(content['home.hero.title'], locale) || t('hero.fallbackTitle');
  const subtitle = t18n(content['home.hero.subtitle'], locale);

  return (
    <>
      <JsonLd data={localBusinessJsonLd(settings, locale, services, hours)} />

      {/* Start: one question at a time, ending in a prepared message to the school. */}
      <section id="start" className="scroll-mt-20 border-b border-border bg-surface">
        <div className="container-page grid gap-5 py-5 sm:gap-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:items-center lg:gap-14 lg:py-16">
          <div>
            <h1 className="text-[22px] leading-[1.2] font-semibold [overflow-wrap:break-word] min-[375px]:text-[24px] sm:text-[38px] sm:leading-[1.15] lg:text-[44px]">{title}</h1>
            {subtitle && <p className="mt-2 max-w-xl text-[15px] text-muted-foreground sm:mt-4 sm:text-lg">{subtitle}</p>}
            <ul className="mt-6 hidden gap-2.5 text-sm sm:grid">
              {(['gearbox', 'places', 'chat'] as const).map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <Check className="size-4 shrink-0 text-success" aria-hidden />
                  {t(`simple.points.${k}`)}
                </li>
              ))}
            </ul>
          </div>
          <QuickChooser
            transmissions={transmissions.length ? [...transmissions] : ['manual', 'automatic']}
            ground={ground}
            city={city}
            packages={chooserPackages}
            theory={{ enabled: settings.theory.enabled, priceTetri: settings.theory.priceGel > 0 ? Math.round(settings.theory.priceGel * 100) : null }}
            contacts={{ whatsapp: settings.contact.whatsapp, instagram: settings.social.instagram, facebook: settings.social.facebook, phone: settings.contact.phone }}
            demo={settings.site.demoMode}
          />
        </div>
      </section>

      {vehicles.length > 0 && (
        <Section id="fleet">
          <SectionHeader
            eyebrow={t('simple.cars.eyebrow')}
            title={t('simple.cars.title')}
            action={
              <Button asChild variant="link">
                <Link href="/vehicles">
                  {t('simple.cars.all')} <ArrowRight />
                </Link>
              </Button>
            }
          />
          <ul className={vehicleGridClass(vehicles.length)}>
            {vehicles.map((v, i) => (
              <li key={v.id}>
                <Link href={`/vehicles/${v.slug}`} className="group block overflow-hidden rounded-lg border border-border bg-background transition-colors hover:border-foreground/30">
                  <VehicleMedia vehicle={v} locale={locale} className="aspect-[16/10]" priority={i === 0} />
                  <div className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {v.brand} {v.model}
                        {v.year ? <span className="font-normal text-muted-foreground"> · {v.year}</span> : null}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-medium">{tt(v.transmission)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {faqs.length > 0 && (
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
            <FaqList items={faqs.slice(0, 4)} locale={locale} />
          </div>
        </Section>
      )}

      <Section id="contact">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <SectionHeader eyebrow={t('contact.eyebrow')} title={t('contact.title')} className="mb-0" />
          <ContactBlock settings={settings} locale={locale} />
        </div>
      </Section>
    </>
  );
}
