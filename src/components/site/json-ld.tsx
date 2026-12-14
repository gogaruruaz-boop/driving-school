import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';
import type { PublicService } from '@/server/catalog';
import { getSiteUrl } from '@/lib/site-url';

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

/** The site identity belongs to the domain even when its homepage redirects to /ka. */
export function webSiteJsonLd(settings: BusinessSettings, locale: Locale) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${getSiteUrl()}/#website`,
    url: `${getSiteUrl()}/`,
    name: t18n(settings.brand.name, locale),
    alternateName: ['POTI Drive School', 'Avtoskola Poti'],
    publisher: { '@id': `${getSiteUrl()}/#business` },
  };
}

/** Valid schema.org LocalBusiness markup. Only configured facts are included. */
const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Groups identical opening intervals into schema.org OpeningHoursSpecification entries. */
export function openingHoursJsonLd(hours: { weekday: number; start: string; end: string }[]) {
  const groups = new Map<string, number[]>();
  for (const h of hours) {
    const key = `${h.start}-${h.end}`;
    groups.set(key, [...(groups.get(key) ?? []), h.weekday]);
  }
  return [...groups.entries()].map(([key, days]) => {
    const [opens, closes] = key.split('-');
    return { '@type': 'OpeningHoursSpecification', dayOfWeek: days.map((d) => DAYS[d]).filter(Boolean), opens, closes };
  });
}

export function localBusinessJsonLd(settings: BusinessSettings, locale: Locale, services: PublicService[], hours: { weekday: number; start: string; end: string }[] = [], alternateNames: string[] = []) {
  const c = settings.contact;
  const name = t18n(settings.brand.name, locale);
  const alternateName = alternateNames.filter((n) => n && n !== name);
  const address = t18n(c.address, locale);
  const city = t18n(c.city, locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${getSiteUrl()}/#business`,
    name,
    ...(alternateName.length ? { alternateName } : {}),
    url: `${getSiteUrl()}/${locale}`,
    logo: `${getSiteUrl()}/brand-v2/poti-logo.png`,
    ...(c.phone ? { telephone: c.phone } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(address ? { address: { '@type': 'PostalAddress', streetAddress: address, ...(city ? { addressLocality: city } : {}), addressCountry: 'GE' } } : {}),
    ...(city ? { areaServed: { '@type': 'City', name: city } } : {}),
    ...(c.mapUrl ? { hasMap: c.mapUrl } : {}),
    ...(hours.length ? { openingHoursSpecification: openingHoursJsonLd(hours) } : {}),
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
      provider: { '@type': 'LocalBusiness', '@id': `${getSiteUrl()}/#business`, name: t18n(settings.brand.name, locale) },
    },
    ...(s.fromPriceTetri !== null ? { priceSpecification: { '@type': 'PriceSpecification', price: (s.fromPriceTetri / 100).toFixed(2), priceCurrency: 'GEL', minPrice: (s.fromPriceTetri / 100).toFixed(2) } } : {}),
  };
}
