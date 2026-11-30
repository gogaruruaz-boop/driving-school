import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SlidersHorizontal } from 'lucide-react';
import { PageHero } from '@/components/site/section';
import { VehicleCard, vehicleFromPrice } from '@/components/site/vehicle-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Link } from '@/i18n/navigation';
import { getPublicServices, getPublicVehicles, nextAvailableForVehicles } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { sql } from '@/server/db';
import { loadAvailabilityContext } from '@/server/booking/context';
import { getDaySlots } from '@/server/booking/engine';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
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
  const ts = await getTranslations('search');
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

  const field = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="container-page py-10">
        <form method="get" className="mb-8 grid gap-3 rounded-lg border border-border bg-background p-4 *:min-w-0 sm:grid-cols-2 lg:grid-cols-[repeat(6,minmax(0,1fr))_auto]" aria-label={t('filters')}>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            {ts('transmission')}
            <select name="transmission" defaultValue={transmission ?? ''} className={field}>
              <option value="">{tc('all')}</option>
              <option value="manual">{tt('manual')}</option>
              <option value="automatic">{tt('automatic')}</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            {ts('lesson')}
            <select name="service" defaultValue={serviceId ?? ''} className={field}>
              <option value="">{tc('all')}</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {t18n(s.name, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            {ts('date')}
            <input type="date" name="date" defaultValue={date ?? ''} min={today} max={addDays(today, settings.booking.maxAdvanceDays)} className={field} />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            {ts('time')}
            <select name="part" defaultValue={part} className={field}>
              <option value="any">{ts('anyTime')}</option>
              <option value="morning">{ts('morning')}</option>
              <option value="afternoon">{ts('afternoon')}</option>
              <option value="evening">{ts('evening')}</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            {t('maxPrice')}
            <input type="number" name="maxPrice" min={0} step={5} inputMode="numeric" defaultValue={maxPrice ? maxPrice / 100 : ''} placeholder="₾" className={field} />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            {t('sort')}
            <select name="sort" defaultValue={sort} className={field}>
              <option value="availability">{t('sortAvailability')}</option>
              <option value="price_asc">{t('sortPriceAsc')}</option>
              <option value="price_desc">{t('sortPriceDesc')}</option>
            </select>
          </label>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-1 lg:flex-nowrap">
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="available" value="1" defaultChecked={onlyAvailable} className="size-4 accent-[var(--brand)]" />
              {t('availableSoon')}
            </label>
            <Button type="submit" className="ml-auto lg:ml-0">
              <SlidersHorizontal />
              {t('apply')}
            </Button>
          </div>
        </form>
        <p className="mb-5 text-sm text-muted-foreground" aria-live="polite">
          {t('results', { count: list.length })}
        </p>
        {list.length ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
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
