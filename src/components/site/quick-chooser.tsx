'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, Check } from 'lucide-react';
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
export function QuickChooser({ transmissions, ground, city, contacts, demo }: ChooserProps) {
  const t = useTranslations('chooser');
  const locale = useLocale() as Locale;
  const [transmission, setTransmission] = useState<Transmission | null>(null);
  const [practices, setPractices] = useState({ ground: false, city: false });
  const [routeCount, setRouteCount] = useState(1);
  const both = practices.ground && practices.city;
  const practice = both ? 'both' : practices.ground ? 'ground' : practices.city ? 'city' : null;
  const service = both ? null : practices.ground ? ground : practices.city ? city : null;
  const money = (tetri: number) => formatMoney(tetri, locale);
  const unitPrice = (item: ChooserService | null) => {
    const prices = pricesFor(item, transmission, transmissions);
    if (!item || !prices.length) return null;
    const price = t(item.unit === 'route' ? 'perRoute' : item.unit === 'hour' ? 'perHour' : 'perLesson', { price: money(Math.min(...prices)) });
    return new Set(prices).size > 1 ? t('fromPrice', { price }) : price;
  };
  const quote = (item: ChooserService | null, count: number) => {
    const prices = pricesFor(item, transmission, transmissions);
    return prices.length ? { amount: Math.min(...prices) * count, from: new Set(prices).size > 1 } : null;
  };
  const groundQuote = practices.ground ? quote(ground, 1) : null;
  const cityQuote = practices.city ? quote(city, routeCount) : null;
  const quotedMoney = (value: { amount: number; from: boolean }) => value.from ? t('fromPrice', { price: money(value.amount) }) : money(value.amount);
  const groundSelection = groundQuote ? t('groundSelection', { price: quotedMoney(groundQuote) }) : null;
  const citySelection = cityQuote ? t('routeSelection', { count: routeCount, price: quotedMoney(cityQuote) }) : null;
  const total = groundQuote || cityQuote ? {
    amount: (groundQuote?.amount ?? 0) + (cityQuote?.amount ?? 0),
    from: !!(groundQuote?.from || cityQuote?.from),
  } : null;

  const pickTransmission = (value: Transmission) => {
    setTransmission(value);
    setPractices((previous) => ({
      ground: previous.ground && pricesFor(ground, value, transmissions).length > 0,
      city: previous.city && pricesFor(city, value, transmissions).length > 0,
    }));
    track('chooser_select', { field: 'transmission', value });
  };
  const pickPractice = (value: Practice) => {
    setPractices((previous) => ({ ...previous, [value]: !previous[value] }));
    track('chooser_select', { field: 'practice', value });
  };

  const lines = [t('msg.greeting')];
  if (transmission) lines.push(t('msg.transmission', { value: t(transmission) }));
  if (groundQuote && ground) {
    lines.push(t('msg.practice', { value: ground.name }));
    lines.push(t('msg.price', { value: both ? groundSelection! : unitPrice(ground)! }));
  }
  if (cityQuote && city) {
    lines.push(t('msg.practice', { value: city.name }));
    lines.push(t('msg.price', { value: routeCount > 1 || both ? citySelection! : unitPrice(city)! }));
  }
  if (both && total) lines.push(t('msg.total', { price: quotedMoney(total) }));
  if (both || (practices.city && routeCount > 1)) lines.push(t('msg.arrangeTogether'));
  lines.push(t('msg.footer'));
  const wa = whatsappLink(contacts.whatsapp, lines.join('\n'));

  const bookingParams = new URLSearchParams();
  if (transmission) bookingParams.set('transmission', transmission);
  if (service) bookingParams.set('service', service.id);
  const bookingHref = `/booking${bookingParams.size ? `?${bookingParams.toString()}` : ''}`;

  return (
    <section aria-labelledby="chooser-title" className="lesson-chooser">
      <h2 id="chooser-title" className="sr-only">{t('title')}</h2>

      <div className="grid gap-5">
        <fieldset>
          <legend className="mb-2 text-[13px] text-muted-foreground">{t('transmissionLabel')}</legend>
          <div className="choice-segments grid grid-cols-2">
            {transmissions.map((value) => (
              <Choice key={value} title={t(value)} selected={transmission === value} onClick={() => pickTransmission(value)} />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] text-muted-foreground">{t('practiceLabel')}</legend>
          <p className="mb-2 text-xs text-muted-foreground">{t('practiceHint')}</p>
          <div className="choice-segments grid grid-cols-2">
            {([['ground', ground], ['city', city]] as const).map(([value, item]) => item && (
              <Choice
                key={value}
                title={t(value)}
                hint={unitPrice(item) ?? t('unavailable')}
                selected={practices[value]}
                disabled={!pricesFor(item, transmission, transmissions).length}
                onClick={() => pickPractice(value)}
              />
            ))}
          </div>
        </fieldset>

        {practices.city && cityQuote && (
          <fieldset>
            <legend className="mb-2 text-[13px] text-muted-foreground">{t('routeCountLabel')}</legend>
            <div className="choice-segments grid grid-cols-4">
              {[1, 2, 3, 4].map((count) => (
                <Choice
                  key={count}
                  title={String(count)}
                  accessibleLabel={t('routeSelection', { count, price: quotedMoney(quote(city, count)!) })}
                  hint={quotedMoney(quote(city, count)!)}
                  selected={routeCount === count}
                  onClick={() => {
                    setRouteCount(count);
                    track('chooser_select', { field: 'routeCount', value: String(count) });
                  }}
                  compact
                />
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div aria-live="polite" aria-atomic="true">
        {total && (
          <dl className="mt-4 space-y-2 border-b border-border pb-3 text-sm">
            {groundSelection && <SummaryRow label={t('ground')} value={groundSelection} />}
            {citySelection && <SummaryRow label={t('city')} value={citySelection} />}
            {both && <SummaryRow label={t('totalLabel')} value={quotedMoney(total)} />}
          </dl>
        )}
      </div>

      <div className="mt-6 grid gap-1">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('chooser_contact', { channel: 'whatsapp', transmission, practice, routeCount: practices.city ? routeCount : undefined })}
            className="whatsapp-button inline-flex min-h-[52px] items-center justify-center gap-2 px-4 py-3 text-center text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <WhatsAppIcon />
            {t('whatsapp')}
          </a>
        )}
        {!both && <Link
          href={bookingHref}
          onClick={() => track('chooser_calendar', { transmission, practice, routeCount: practices.city ? routeCount : undefined })}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-sm px-2 text-center text-[13px] underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {t('onlineLink')}
          <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
        </Link>}
        {both && <p className="text-xs leading-relaxed text-muted-foreground">{t('combinedWhatsapp')}</p>}
        {!both && practices.city && routeCount > 1 && <p className="text-xs leading-relaxed text-muted-foreground">{t('calendarSingleLesson')}</p>}
        {!wa && !contacts.phone && <p className="text-sm text-muted-foreground">{demo ? t('noContactsDemo') : t('noContacts')}</p>}
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <p>{t('paymentNote')}</p>
        {contacts.phone && (
          <a
            href={`tel:${contacts.phone.replace(/\s/g, '')}`}
            onClick={() => track('chooser_contact', { channel: 'phone', transmission, practice, routeCount: practices.city ? routeCount : undefined })}
            className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {t('call')}
          </a>
        )}
      </div>
    </section>
  );
}

function Choice({ title, hint, accessibleLabel, selected, disabled, onClick, compact = false }: {
  title: string;
  hint?: string;
  accessibleLabel?: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={accessibleLabel}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative min-h-[50px] min-w-0 py-3 transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50',
        compact ? 'flex flex-col items-center justify-center gap-0.5 px-1 text-center text-sm' : 'grid content-center gap-1 px-3 pr-7 text-left',
        selected ? 'bg-brand text-brand-foreground' : 'hover:bg-surface',
      )}
    >
      <span className="text-[15px] leading-snug">{title}</span>
      {hint && <span className={compact ? 'text-xs leading-snug opacity-75' : 'sr-only'}>{hint}</span>}
      {selected && !compact && <Check className="absolute top-4 right-2 size-3.5" aria-hidden />}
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
