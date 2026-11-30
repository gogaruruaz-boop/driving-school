import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { VehicleMedia } from './vehicle-media';
import { AvailabilityIndicator } from './availability-indicator';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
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

export function VehicleCard({ vehicle, services, next, locale, priority }: { vehicle: PublicVehicle; services: PublicService[]; next: NextSlot | null; locale: Locale; priority?: boolean }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const tt = useTranslations('transmission');
  const tn = useTranslations('nav');
  const own = services.filter((s) => vehicle.serviceIds.includes(s.id));
  const minutes = own.flatMap((s) => s.durations.map((d) => d.minutes));
  const from = vehicleFromPrice(vehicle, services);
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
        <dl className="grid grid-cols-2 gap-3 border-y border-border py-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t('stages')}</dt>
            <dd className="mt-0.5 leading-snug">{own.map((s) => shortServiceName(s.key, t18n(s.name, locale), tn)).join(', ') || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('duration')}</dt>
            <dd className="mt-0.5 tabular">{minutes.length ? `${Math.min(...minutes)}–${Math.max(...minutes)} ${tc('min')}` : '—'}</dd>
          </div>
        </dl>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs text-muted-foreground">{tc('from')}</p>
          <p className="text-xl font-semibold whitespace-nowrap tabular">
            {from !== null ? formatMoney(from, locale) : '—'}
            <span className="ml-1 text-sm font-normal text-muted-foreground">/ {tc('lesson')}</span>
          </p>
        </div>
        <AvailabilityIndicator start={vehicle.bookable ? (next?.start ?? null) : null} locale={locale} compact />
        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <Button asChild variant="brand">
            <Link href={`/booking?vehicle=${vehicle.id}&transmission=${vehicle.transmission}`}>{tc('book')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/vehicles/${vehicle.slug}`}>{tc('details')}</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
