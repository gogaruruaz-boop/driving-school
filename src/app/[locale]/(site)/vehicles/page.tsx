import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/site/section';
import { VehicleCard, vehicleFromPrice, vehicleGridClass } from '@/components/site/vehicle-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Link } from '@/i18n/navigation';
import { getPublicServices, getPublicVehicles, nextAvailableForVehicles } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { sql } from '@/server/db';
import { loadAvailabilityContext } from '@/server/booking/context';
import { getDaySlots } from '@/server/booking/engine';
import { pageMetadata } from '@/lib/seo';
import { addDays, isValidLocalDate, toLocalDate, toLocalTime } from '@/lib/time';
import { inDayPart, type DayPart } from '@/lib/day-parts';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/vehicles', 'vehicles');
}

type SP = { transmission?: string; service?: string; date?: string; part?: string; maxPrice?: string; available?: string; sort?: string };

export default async function VehiclesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations('vehicles');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const [settings, services, vehicles, next] = await Promise.all([getSettings(), getPublicServices(), getPublicVehicles(), nextAvailableForVehicles()]);
  const today = toLocalDate(Date.now());

  const transmission = sp.transmission === 'manual' || sp.transmission === 'automatic' ? sp.transmission : null;
  const serviceId = services.some((s) => s.id === sp.service) ? sp.service! : null;
  const date = sp.date && isValidLocalDate(sp.date) && sp.date >= today ? sp.date : null;
  const part = (['morning', 'afternoon', 'evening'].includes(sp.part ?? '') ? sp.part : 'any') as DayPart;
  const maxPrice = sp.maxPrice && Number(sp.maxPrice) > 0 ? Math.round(Number(sp.maxPrice) * 100) : null;
  const onlyAvailable = sp.available === '1';

  let list = vehicles.filter((v) => (!transmission || v.transmission === transmission) && (!serviceId || v.serviceIds.includes(serviceId)));
  if (maxPrice) list = list.filter((v) => (vehicleFromPrice(v, services) ?? Infinity) <= maxPrice);
  if (onlyAvailable) {
    const limit = Date.parse(`${addDays(today, 7)}T23:59:59+04:00`);
    list = list.filter((v) => v.bookable && next[v.id] && Date.parse(next[v.id]!.start) <= limit);
  }

  // Date / time-of-day filter: keep vehicles with at least one free slot on that date.
  const freeOnDate: Record<string, number> = {};
  if (date) {
    for (const s of services.filter((x) => !serviceId || x.id === serviceId)) {
      if (!s.durations.length) continue;
      const ctx = await loadAvailabilityContext(sql, { serviceId: s.id, fromLocal: date, toLocal: date, rules: settings.booking });
      const minutes = Math.min(...s.durations.map((d) => d.minutes));
      for (const v of list) {
        if (!v.serviceIds.includes(s.id)) continue;
        const slots = getDaySlots(ctx, { transmission: v.transmission, durationMinutes: minutes, vehicleId: v.id }, date).filter((x) => inDayPart(toLocalTime(x.start), part));
        freeOnDate[v.id] = Math.max(freeOnDate[v.id] ?? 0, slots.length);
      }
    }
    list = list.filter((v) => (freeOnDate[v.id] ?? 0) > 0);
  }

  const sort = sp.sort ?? 'availability';
  list = [...list].sort((a, b) => {
    if (sort === 'price_asc') return (vehicleFromPrice(a, services) ?? 1e9) - (vehicleFromPrice(b, services) ?? 1e9);
    if (sort === 'price_desc') return (vehicleFromPrice(b, services) ?? 0) - (vehicleFromPrice(a, services) ?? 0);
    const na = next[a.id] ? Date.parse(next[a.id]!.start) : Infinity;
    const nb = next[b.id] ? Date.parse(next[b.id]!.start) : Infinity;
    return na - nb || a.code.localeCompare(b.code);
  });

  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="container-page py-10">
        {/* Only a gearbox switch: with a small fleet more filters are noise (URL filters still work). */}
        <nav aria-label={t('filters')} className="mb-6 flex flex-wrap gap-2">
          {([null, 'manual', 'automatic'] as const).map((tr) => (
            <Link
              key={tr ?? 'all'}
              href={tr ? `/vehicles?transmission=${tr}` : '/vehicles'}
              aria-current={transmission === tr ? 'page' : undefined}
              className={`rounded-full border px-4 py-1.5 text-sm ${transmission === tr ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/40'}`}
            >
              {tr ? tt(tr) : tc('all')}
            </Link>
          ))}
        </nav>
        <p className="mb-5 text-sm text-muted-foreground" aria-live="polite">
          {t('results', { count: list.length })}
        </p>
        {list.length ? (
          <div className={vehicleGridClass(list.length)}>
            {list.map((v, i) => (
              <VehicleCard key={v.id} vehicle={v} services={services} next={next[v.id] ?? null} locale={locale} priority={i === 0} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={t('emptyTitle')}
            description={t('emptyText')}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="outline">
                  <Link href="/vehicles">{t('reset')}</Link>
                </Button>
                <Button asChild variant="brand">
                  <Link href="/booking">{tc('bookLesson')}</Link>
                </Button>
              </div>
            }
          />
        )}
      </div>
    </>
  );
}
