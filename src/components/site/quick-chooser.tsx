'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Banknote, CalendarDays, Check, Phone } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';
import { whatsappLink } from '@/lib/contact-links';
import { track } from '@/lib/analytics-client';
import { cn } from '@/lib/utils';
import { WhatsAppIcon } from './brand-icons';
import type { Locale } from '@/lib/locales';

type Transmission = 'manual' | 'automatic';
type Practice = 'ground' | 'city';

export interface ChooserService {
  id: string;
  name: string;
  unit: 'lesson' | 'hour' | 'route';
  prices: { transmission: Transmission | null; priceTetri: number }[];
}

export interface ChooserPackage {
  id: string;
  name: string;
  serviceId: string;
  transmission: Transmission | null;
  lessons: number;
  priceTetri: number;
}

export interface ChooserProps {
  transmissions: Transmission[];
  ground: ChooserService | null;
  city: ChooserService | null;
  packages: ChooserPackage[];
  contacts: { whatsapp: string; phone: string };
  demo: boolean;
}

/** A generic price applies to both gearboxes; otherwise only use the matching available gearbox. */
function pricesFor(service: ChooserService | null, transmission: Transmission | null, offered: Transmission[]): number[] {
  if (!service) return [];
  return service.prices
    .filter((price) => price.transmission === null || (transmission ? price.transmission === transmission : offered.includes(price.transmission)))
    .map((price) => price.priceTetri);
}

/** Optional choices prepare a chat message. The calendar remains a separate booking for one lesson. */
export function QuickChooser({ transmissions, ground, city, packages, contacts, demo }: ChooserProps) {
  const t = useTranslations('chooser');
  const locale = useLocale() as Locale;
  const [transmission, setTransmission] = useState<Transmission | null>(null);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [packageId, setPackageId] = useState<string | null>(null);

  const service = practice === 'ground' ? ground : practice === 'city' ? city : null;
  const matchingPackages = practice === 'city' && city?.unit === 'route' && transmission
    ? packages.filter((item) => item.serviceId === city.id && (!item.transmission || item.transmission === transmission) && item.lessons > 1)
    : [];
  const selectedPackage = matchingPackages.find((item) => item.id === packageId);
  const money = (tetri: number) => formatMoney(tetri, locale);
  const unitPrice = (item: ChooserService | null) => {
    const prices = pricesFor(item, transmission, transmissions);
    if (!item || !prices.length) return null;
    const price = t(item.unit === 'route' ? 'perRoute' : item.unit === 'hour' ? 'perHour' : 'perLesson', { price: money(Math.min(...prices)) });
    return new Set(prices).size > 1 ? t('fromPrice', { price }) : price;
  };
  const selectedPrice = selectedPackage
    ? t('packagePrice', { count: selectedPackage.lessons, price: money(selectedPackage.priceTetri) })
    : unitPrice(service);

  const pickTransmission = (value: Transmission) => {
    setTransmission(value);
    setPackageId(null);
    if (service && !pricesFor(service, value, transmissions).length) setPractice(null);
    track('chooser_select', { field: 'transmission', value });
  };
  const pickPractice = (value: Practice) => {
    setPractice(value);
    setPackageId(null);
    track('chooser_select', { field: 'practice', value });
  };

  const lines = [t('msg.greeting')];
  if (transmission) lines.push(t('msg.transmission', { value: t(transmission) }));
  if (service) lines.push(t('msg.practice', { value: service.name }));
  if (selectedPrice) lines.push(t('msg.price', { value: selectedPrice }));
  lines.push(t('msg.footer'));
  const wa = whatsappLink(contacts.whatsapp, lines.join('\n'));

  const bookingParams = new URLSearchParams();
  if (transmission) bookingParams.set('transmission', transmission);
  if (service) bookingParams.set('service', service.id);
  const bookingHref = `/booking${bookingParams.size ? `?${bookingParams.toString()}` : ''}`;

  return (
    <section aria-labelledby="chooser-title" className="rounded-2xl border border-border bg-background p-4 shadow-sm sm:p-6">
      <h2 id="chooser-title" className="text-lg font-semibold sm:text-xl">{t('title')}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t('intro')}</p>

      <div className="mt-5 grid gap-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('transmissionLabel')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {transmissions.map((value) => (
              <Choice key={value} title={t(value)} selected={transmission === value} onClick={() => pickTransmission(value)} />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('practiceLabel')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {([['ground', ground], ['city', city]] as const).map(([value, item]) => item && (
              <Choice
                key={value}
                title={t(value)}
                hint={unitPrice(item) ?? t('unavailable')}
                selected={practice === value}
                disabled={!pricesFor(item, transmission, transmissions).length}
                onClick={() => pickPractice(value)}
              />
            ))}
          </div>
        </fieldset>

        {matchingPackages.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t('routeCountLabel')}</legend>
            <div className="flex flex-wrap gap-2">
              <Choice title={t('oneRoute')} selected={!selectedPackage} onClick={() => setPackageId(null)} compact />
              {matchingPackages.map((item) => (
                <Choice
                  key={item.id}
                  title={t('routeOption', { count: item.lessons })}
                  hint={money(item.priceTetri)}
                  selected={selectedPackage?.id === item.id}
                  onClick={() => {
                    setPackageId(item.id);
                    track('chooser_select', { field: 'package', value: item.id });
                  }}
                  compact
                />
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div aria-live="polite" aria-atomic="true">
        {(transmission || service) && (
          <dl className="mt-4 grid gap-1.5 rounded-lg bg-surface p-3 text-sm">
            {transmission && <SummaryRow label={t('sumTransmission')} value={t(transmission)} />}
            {service && <SummaryRow label={t('sumPractice')} value={service.name} />}
            {selectedPrice && <SummaryRow label={t('sumPrice')} value={selectedPrice} />}
          </dl>
        )}
      </div>

      <div className="mt-5 grid gap-2">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('chooser_contact', { channel: 'whatsapp', transmission, practice, package: selectedPackage?.id })}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-center text-sm font-medium text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:text-base"
          >
            <WhatsAppIcon />
            {t('whatsapp')}
          </a>
        )}
        <Link
          href={bookingHref}
          onClick={() => track('chooser_calendar', { transmission, practice })}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border-strong px-3 py-2.5 text-center text-sm font-medium transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          {t('onlineLink')}
        </Link>
        {selectedPackage && <p className="text-xs leading-relaxed text-muted-foreground">{t('calendarSingleLesson')}</p>}
        {!wa && !contacts.phone && <p className="text-sm text-muted-foreground">{demo ? t('noContactsDemo') : t('noContacts')}</p>}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-3 text-sm">
        <p className="inline-flex items-center gap-2 text-muted-foreground">
          <Banknote className="size-4 shrink-0" aria-hidden />
          {t('paymentNote')}
        </p>
        {contacts.phone && (
          <a
            href={`tel:${contacts.phone.replace(/\s/g, '')}`}
            onClick={() => track('chooser_contact', { channel: 'phone', transmission, practice })}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Phone className="size-4" aria-hidden />
            {t('call')}
          </a>
        )}
      </div>
    </section>
  );
}

function Choice({ title, hint, selected, disabled, onClick, compact = false }: {
  title: string;
  hint?: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative min-h-12 rounded-lg border px-3 py-3 pr-8 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50',
        compact ? 'flex min-w-0 flex-1 flex-col justify-center gap-0.5 text-sm' : 'grid content-center gap-1',
        selected ? 'border-brand bg-surface' : 'border-border-strong hover:border-brand/50 hover:bg-surface',
      )}
    >
      <span className="text-sm leading-snug font-medium sm:text-base">{title}</span>
      {hint && <span className="text-xs leading-snug text-muted-foreground sm:text-sm">{hint}</span>}
      {selected && <Check className="absolute top-3 right-2 size-4 text-brand" aria-hidden />}
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
