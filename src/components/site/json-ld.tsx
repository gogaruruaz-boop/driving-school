import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';
import type { PublicService } from '@/server/catalog';

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

/** schema.org DrivingSchool (a LocalBusiness / EducationalOrganization subtype). Only configured facts are included. */
export function localBusinessJsonLd(settings: BusinessSettings, locale: Locale, services: PublicService[]) {
  const c = settings.contact;
  const address = t18n(c.address, locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'DrivingSchool',
    name: t18n(settings.brand.name, locale),
    url: `${site()}/${locale}`,
    ...(c.phone ? { telephone: c.phone } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(address ? { address: { '@type': 'PostalAddress', streetAddress: address, addressCountry: 'GE' } } : {}),
    currenciesAccepted: 'GEL',
    ...(Object.values(settings.social).filter(Boolean).length ? { sameAs: Object.values(settings.social).filter(Boolean) } : {}),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Practical driving lessons',
      itemListElement: services.map((s) => serviceJsonLd(s, locale, settings)),
    },
  };
}

export function serviceJsonLd(s: PublicService, locale: Locale, settings: BusinessSettings) {
  return {
    '@type': 'Offer',
    itemOffered: {
      '@type': 'Service',
      name: t18n(s.name, locale),
      description: t18n(s.shortDescription, locale),
      provider: { '@type': 'DrivingSchool', name: t18n(settings.brand.name, locale) },
    },
    ...(s.fromPriceTetri !== null ? { priceSpecification: { '@type': 'PriceSpecification', price: (s.fromPriceTetri / 100).toFixed(2), priceCurrency: 'GEL', minPrice: (s.fromPriceTetri / 100).toFixed(2) } } : {}),
  };
}
