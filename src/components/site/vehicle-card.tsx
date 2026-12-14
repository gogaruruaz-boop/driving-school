import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { VehicleMedia } from './vehicle-media';
import { AvailabilityIndicator } from './availability-indicator';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
import { durationLabel } from '@/lib/units';
import type { Locale } from '@/lib/locales';
import type { PublicService, PublicVehicle, NextSlot } from '@/server/catalog';

export function vehicleFromPrice(v: PublicVehicle, services: PublicService[]): number | null {
  const prices = services
    .filter((s) => v.serviceIds.includes(s.id))
    .flatMap((s) => s.durations.filter((d) => !d.transmission || d.transmission === v.transmission).map((d) => d.priceTetri));
  return prices.length ? Math.min(...prices) : null;
}

const SHORT: Record<string, 'stage1' | 'stage2' | 'mockExam'> = { stage1: 'stage1', stage2: 'stage2', mock_exam: 'mockExam' };

/** Short service label ("Stage 1") from the navigation catalogue, falling back to the CMS name. */
export function shortServiceName(key: string, fallback: string, tn: (k: 'stage1' | 'stage2' | 'mockExam') => string) {
  return SHORT[key] ? tn(SHORT[key]) : fallback;
}

export function VehicleCard({ vehicle, services, service, next, locale, priority }: { vehicle: PublicVehicle; services: PublicService[]; service?: PublicService; next: NextSlot | null; locale: Locale; priority?: boolean }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const tt = useTranslations('transmission');
  const tn = useTranslations('nav');
  const context = service ? [service] : services;
  const own = context.filter((s) => vehicle.serviceIds.includes(s.id));
  const from = vehicleFromPrice(vehicle, context);
  const pricedDuration = service?.durations.find((d) => d.priceTetri === from && (!d.transmission || d.transmission === vehicle.transmission));
  const unit = service && pricedDuration ? durationLabel(service.unit, pricedDuration.minutes, tc as never) : tc('lesson');
  const bookingParams = new URLSearchParams({ vehicle: vehicle.id, transmission: vehicle.transmission });
  if (service) bookingParams.set('service', service.id);
  if (pricedDuration) bookingParams.set('duration', String(pricedDuration.minutes));
  const title = `${vehicle.brand} ${vehicle.model}`;
  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-border bg-background transition-[box-shadow,border-color] duration-200 hover:border-border-strong hover:shadow-md">
      <Link href={`/vehicles/${vehicle.slug}`} className="relative block" tabIndex={-1} aria-hidden>
        <VehicleMedia vehicle={vehicle} locale={locale} priority={priority} className="aspect-[16/10] transition-transform duration-500 ease-out group-hover:[&_svg]:scale-[1.015]" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Badge variant="dark">{tt(vehicle.transmission)}</Badge>
          {vehicle.isDemo && <Badge variant="warning">{tc('demo')}</Badge>}
        </div>
        <span className="absolute top-3 right-3 rounded-sm bg-background/80 px-1.5 py-0.5 text-xs font-medium tabular text-muted-foreground">#{vehicle.code}</span>
      </Link>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="text-lg font-semibold">
            <Link href={`/vehicles/${vehicle.slug}`} className="hover:underline">
              {title}
            </Link>
          </h3>
          <p className="text-sm text-muted-foreground">
            {vehicle.year ? `${vehicle.year} · ` : ''}
            {tt(vehicle.transmission)}
            {t18n(vehicle.color, locale) ? ` · ${t18n(vehicle.color, locale)}` : ''}
          </p>
        </div>
        <dl className="border-y border-border py-3 text-sm">
          <dt className="text-xs text-muted-foreground">{t('stages')}</dt>
          <dd className="mt-0.5 leading-snug">{own.map((s) => shortServiceName(s.key, t18n(s.name, locale), tn)).join(', ') || '—'}</dd>
        </dl>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs text-muted-foreground">{tc('from')}</p>
          <p className="text-xl font-semibold whitespace-nowrap tabular">
            {from !== null ? formatMoney(from, locale) : '—'}
            <span className="ml-1 text-sm font-normal text-muted-foreground">/ {unit}</span>
          </p>
        </div>
        <AvailabilityIndicator start={vehicle.bookable ? (next?.start ?? null) : null} locale={locale} compact />
        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <Button asChild variant="brand">
            <Link href={`/booking?${bookingParams.toString()}`}>{tc('book')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/vehicles/${vehicle.slug}`}>{tc('details')}</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

/** Card grid sized to the fleet: a small fleet gets wider cards instead of an empty third column. */
export function vehicleGridClass(count: number): string {
  return count <= 2 ? 'grid gap-5 sm:grid-cols-2 lg:max-w-4xl' : 'grid gap-5 md:grid-cols-2 lg:grid-cols-3';
}
