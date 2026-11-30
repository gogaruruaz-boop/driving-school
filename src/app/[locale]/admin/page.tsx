import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AlertTriangle, Plus } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { PageHeader, Panel, StatCard } from '@/components/admin/ui';
import { RangeFilter } from '@/components/admin/range-filter';
import { HourBarsChart, RevenueTrendChart } from '@/components/admin/charts';
import { BarList } from '@/components/admin/bar-list';
import { StatusBadge } from '@/components/booking/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { requirePagePermission } from '@/server/auth/guards';
import { dashboardKpis, peakHours, presetRange, rangeBounds, revenueBy, revenueSeries, unallocatedRevenue, utilization } from '@/server/reports';
import { listBookings } from '@/server/admin/bookings';
import { formatMoney } from '@/lib/money';
import { formatDate, formatTime, toLocalDate } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'dashboard.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.dashboard');
  const tt = await getTranslations('transmission');
  const range = presetRange(sp.range, { from: sp.from, to: sp.to });
  const finance = user.permissions.has('finance.view') || user.permissions.has('payments.view');
  const today = toLocalDate(Date.now());
  const tb = rangeBounds({ from: today, to: today });

  const [k, series, hours, util, byService, byTransmission, byVehicle, unallocated, todays] = await Promise.all([
    dashboardKpis(range),
    revenueSeries(range),
    peakHours(range),
    utilization(range),
    revenueBy(range, 'service'),
    revenueBy(range, 'transmission'),
    revenueBy(range, 'vehicle'),
    unallocatedRevenue(range),
    listBookings({ from: tb.start, to: tb.end, limit: 30 }),
  ]);
  const money = (v: number) => formatMoney(v, locale, { compact: true });
  const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('rangeLabel', { from: formatDate(range.from, locale), to: formatDate(range.to, locale) })}
        actions={
          user.permissions.has('bookings.manage') && (
            <Button asChild variant="brand" size="sm">
              <Link href="/admin/bookings/new">
                <Plus />
                {t('newBooking')}
              </Link>
            </Button>
          )
        }
      />
      <div className="mb-6">
        <RangeFilter preset={range.preset} from={range.from} to={range.to} />
      </div>

      {k.needsAttention > 0 && (
        <Alert variant="warning" className="mb-6" title={t('attentionTitle', { count: k.needsAttention })}>
          <Link href="/admin/bookings?attention=1" className="underline">
            {t('attentionLink')}
          </Link>
        </Alert>
      )}

      <section aria-label={t('operations')} className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <StatCard label={t('todayBookings')} value={k.todayCount} />
        <StatCard label={t('upcoming')} value={k.upcomingWeek} hint={t('next7days')} />
        <StatCard label={t('completed')} value={k.lessons.completed} />
        <StatCard label={t('cancelled')} value={k.lessons.cancelled} />
        <StatCard label={t('noShows')} value={k.lessons.noShow} tone={k.lessons.noShow ? 'warning' : 'default'} />
        <StatCard label={t('conversion')} value={pct(k.conversion.rate)} hint={t('conversionHint', { confirmed: k.conversion.confirmed, started: k.conversion.started })} />
        <StatCard label={t('newCustomers')} value={k.customers.new} />
        <StatCard label={t('returningCustomers')} value={k.customers.returning} />
      </section>

      {finance && (
        <section aria-label={t('financeLabel')} className="mb-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            <StatCard label={t('revenueRange')} value={money(k.revenue.range.net)} hint={t('confirmedRevenueHint')} tone="success" />
            <StatCard label={t('revenueToday')} value={money(k.revenue.today.net)} />
            <StatCard label={t('revenueWeek')} value={money(k.revenue.week.net)} />
            <StatCard label={t('revenueMonth')} value={money(k.revenue.month.net)} />
            <StatCard label={t('refunds')} value={money(k.revenue.range.refunded)} />
            <StatCard label={t('expenses')} value={money(k.expenses)} />
            <StatCard label={t('profitEstimate')} value={money(k.profitEstimate)} hint={t('profitHint')} tone={k.profitEstimate < 0 ? 'danger' : 'default'} />
            <StatCard label={t('outstanding')} value={money(k.outstanding.amount)} hint={t('outstandingHint', { count: k.outstanding.count })} tone={k.outstanding.amount ? 'warning' : 'default'} />
            <StatCard label={t('packageSales')} value={money(k.packages.amount)} hint={t('packageSalesHint', { count: k.packages.count })} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t('managementNote')}</p>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title={t('todaySchedule')} actions={<Link href="/admin/calendar" className="text-sm text-muted-foreground hover:text-foreground">{t('openCalendar')}</Link>} bodyClassName="p-0">
          {todays.rows.length ? (
            <ul className="divide-y divide-border">
              {todays.rows.map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/bookings/${b.id}`} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 px-4 py-3 text-sm hover:bg-surface/60">
                    <span className="font-medium tabular">{formatTime(b.starts_at, locale)}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{b.student_name ?? '—'}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t18n(b.service_name, locale)} · {b.vehicle_label} · {t18n(b.instructor_name, locale)}
                      </span>
                    </span>
                    <StatusBadge status={b.status} paymentStatus={b.payment_status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4">
              <EmptyState title={t('noLessonsToday')} />
            </div>
          )}
        </Panel>
        <Panel title={t('peakHours')}>
          <HourBarsChart data={Array.from({ length: 14 }, (_, i) => i + 8).map((h) => ({ hour: `${h}:00`, count: hours.find((x) => x.hour === h)?.count ?? 0 }))} label={t('lessons')} empty={t('noData')} />
        </Panel>
      </div>

      {finance && (
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Panel title={t('revenueTrend')} className="xl:col-span-3">
            <RevenueTrendChart data={series.map((s) => ({ day: s.day, label: formatDate(s.day, locale, 'short'), revenue: s.revenue }))} label={t('confirmedRevenue')} empty={t('noData')} />
          </Panel>
          <Panel title={t('byStage')}>
            <BarList rows={byService.map((r) => ({ label: t18n(r.label as never, locale), value: r.amount }))} format={money} empty={t('noData')} />
          </Panel>
          <Panel title={t('byTransmission')}>
            <BarList rows={byTransmission.map((r) => ({ label: tt(r.key as 'manual'), value: r.amount }))} format={money} empty={t('noData')} />
          </Panel>
          <Panel title={t('byVehicle')}>
            <BarList rows={byVehicle.map((r) => ({ label: String(r.label), value: r.amount }))} format={money} empty={t('noData')} />
            {(unallocated.package || unallocated.gift_certificate) && (
              <p className="mt-4 text-xs text-muted-foreground">{t('unallocated', { amount: money((unallocated.package ?? 0) + (unallocated.gift_certificate ?? 0)) })}</p>
            )}
          </Panel>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title={t('vehicleUtilization')}>
          <BarList rows={util.vehicles.map((v) => ({ label: v.label, value: Math.round(v.rate * 100), hint: t('bookedHours', { booked: Math.round(v.booked / 60), available: Math.round(v.available / 60) }) }))} format={(v) => `${v}%`} empty={t('noData')} />
        </Panel>
        <Panel title={t('instructorUtilization')}>
          <BarList rows={util.instructors.map((v) => ({ label: t18n(v.label, locale), value: Math.round(v.rate * 100), hint: t('bookedHours', { booked: Math.round(v.booked / 60), available: Math.round(v.available / 60) }) }))} format={(v) => `${v}%`} empty={t('noData')} />
        </Panel>
      </div>
      {!finance && (
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
          <AlertTriangle className="size-3.5" /> {t('noFinanceAccess')}
        </p>
      )}
    </>
  );
}
