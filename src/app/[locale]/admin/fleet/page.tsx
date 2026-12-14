import { getTranslations, setRequestLocale } from 'next-intl/server';
import { TriangleAlert, Wrench } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import { fleetOverview, vehicleReminders } from '@/server/fleet';
import { formatMoney } from '@/lib/money';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function FleetPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'fleet.view');
  const t = await getTranslations('admin.fleetPage');
  const tt = await getTranslations('transmission');
  const vehicles = await fleetOverview();
  const finance = user.permissions.has('finance.view');
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {vehicles.map((v) => {
          const reminders = vehicleReminders(v);
          return (
            <Link key={v.id} href={`/admin/fleet/${v.id}`} className="group rounded-lg border border-border bg-background p-5 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground tabular">#{v.code}</p>
                  <p className="text-lg font-semibold group-hover:underline">
                    {v.brand} {v.model}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {v.year ?? '—'} · {tt(v.transmission as 'manual')} · {v.license_plate || t('noPlate')}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {!v.is_active ? <Badge variant="outline">{t('inactive')}</Badge> : v.in_maintenance ? <Badge variant="warning"><Wrench className="size-3" /> {t('inMaintenance')}</Badge> : v.is_bookable ? <Badge variant="success">{t('bookable')}</Badge> : <Badge variant="outline">{t('notBookable')}</Badge>}
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">{t('mileage')}</dt>
                  <dd className="tabular">{v.mileage_km.toLocaleString('en')} km</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t('lessonsMonth')}</dt>
                  <dd className="tabular">{v.lessons_month}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t('completedTotal')}</dt>
                  <dd className="tabular">{v.completed_total}</dd>
                </div>
                {finance && (
                  <>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('revenue')}</dt>
                      <dd className="tabular">{formatMoney(v.revenue_total, locale, { compact: true })}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('fuel')}</dt>
                      <dd className="tabular">{formatMoney(v.fuel_total, locale, { compact: true })}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('maintenance')}</dt>
                      <dd className="tabular">{formatMoney(v.maintenance_total, locale, { compact: true })}</dd>
                    </div>
                  </>
                )}
              </dl>
              {(reminders.length > 0 || v.open_reports > 0) && (
                <ul className="mt-4 grid gap-1 text-xs">
                  {reminders.map((r) => (
                    <li key={r.item} className={r.status === 'overdue' ? 'text-danger' : 'text-warning'}>
                      <TriangleAlert className="mr-1 inline size-3" />
                      {t(`reminders.${r.item}`, { due: r.due })} · {t(`reminderStatus.${r.status}`)}
                    </li>
                  ))}
                  {v.open_reports > 0 && <li className="text-warning">{t('openReports', { count: v.open_reports })}</li>}
                </ul>
              )}
            </Link>
          );
        })}
      </div>
      {user.permissions.has('fleet.manage') && <ResourceSection resource="vehicles" locale={locale} canEdit />}
    </>
  );
}
