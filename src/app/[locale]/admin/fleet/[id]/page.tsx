import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { PageHeader, Panel, StatCard } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { InlineResourceForm, PhotoManager, ResolveReport, VehicleRelations } from '@/components/admin/fleet-ui';
import { requirePagePermission } from '@/server/auth/guards';
import { dynamicOptions, listResource } from '@/server/admin/resources';
import { fleetOverview, vehicleReminders } from '@/server/fleet';
import { mediaUrl } from '@/server/catalog';
import { sql } from '@/server/db';
import { RESOURCES } from '@/lib/resources';
import { formatMoney } from '@/lib/money';
import { formatDateTime } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function VehicleAdminPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'fleet.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('admin.fleetPage');
  const canManage = user.permissions.has('fleet.manage');
  const [rows, overview, options, photos, services, instructors, vs, iv, reports, downtime] = await Promise.all([
    listResource('vehicles'),
    fleetOverview(),
    dynamicOptions(locale),
    sql<{ id: string; is_primary: boolean; media_id: string; storage: string; url: string | null }[]>`
      select vp.id, vp.is_primary, m.id as media_id, m.storage, m.url from vehicle_photos vp join media_files m on m.id = vp.media_id
      where vp.vehicle_id = ${id} order by vp.is_primary desc, vp.sort_order, vp.created_at
    `,
    sql<{ id: string; name: I18nText }[]>`select id, name from services order by sort_order`,
    sql<{ id: string; name: I18nText }[]>`select id, display_name as name from instructors where is_active order by sort_order`,
    sql<{ service_id: string }[]>`select service_id from vehicle_services where vehicle_id = ${id}`,
    sql<{ instructor_id: string; is_primary: boolean }[]>`select instructor_id, is_primary from instructor_vehicles where vehicle_id = ${id}`,
    sql<{ id: string; severity: string; category: string; description: string; status: string; created_at: Date; reporter: string | null; resolution_note: string | null; mileage_km: number | null }[]>`
      select r.id, r.severity, r.category, r.description, r.status, r.created_at, p.full_name as reporter, r.resolution_note, r.mileage_km
      from vehicle_condition_reports r left join profiles p on p.id = r.reported_by where r.vehicle_id = ${id} order by r.created_at desc limit 30
    `,
    sql<{ id: string; starts_at: Date; ends_at: Date; kind: string; reason: string | null }[]>`
      select id, starts_at, ends_at, kind, reason from availability_exceptions where resource_type = 'vehicle' and resource_id = ${id} and ends_at > now() - interval '90 days' order by starts_at desc
    `,
  ]);
  const vehicle = rows.find((r) => r.id === id);
  if (!vehicle) notFound();
  const stats = overview.find((v) => v.id === id)!;
  const reminders = vehicleReminders(stats);
  const finance = user.permissions.has('finance.view');
  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/fleet" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {t('back')}
          </Link>
        }
        title={`${vehicle.brand} ${vehicle.model} #${vehicle.code}`}
        description={`${stats.mileage_km.toLocaleString('en')} km`}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={t('completedTotal')} value={stats.completed_total} />
        <StatCard label={t('lessonsMonth')} value={stats.lessons_month} />
        {finance && <StatCard label={t('revenue')} value={formatMoney(stats.revenue_total, locale, { compact: true })} />}
        {finance && <StatCard label={t('costs')} value={formatMoney(stats.fuel_total + stats.maintenance_total, locale, { compact: true })} hint={`${t('fuel')} ${formatMoney(stats.fuel_total, locale, { compact: true })} · ${t('maintenance')} ${formatMoney(stats.maintenance_total, locale, { compact: true })}`} />}
      </div>
      {reminders.length > 0 && (
        <ul className="mb-6 grid gap-1 rounded-md border border-warning/30 bg-warning-soft p-3 text-sm">
          {reminders.map((r) => (
            <li key={r.item} className={r.status === 'overdue' ? 'text-danger' : 'text-warning'}>
              <TriangleAlert className="mr-1.5 inline size-3.5" />
              {t(`reminders.${r.item}`, { due: r.due })} · {t(`reminderStatus.${r.status}`)}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-6">
          <Panel title={t('profile')}>
            {canManage ? <InlineResourceForm resource="vehicles" def={RESOURCES.vehicles} row={vehicle as never} options={options} /> : <p className="text-sm text-muted-foreground">{t('readOnly')}</p>}
          </Panel>
        </div>
        <div className="grid content-start gap-6">
          <Panel title={t('photos')}>
            {canManage ? (
              <PhotoManager vehicleId={id} photos={photos.map((p) => ({ id: p.id, url: mediaUrl({ id: p.media_id, storage: p.storage, url: p.url }), isPrimary: p.is_primary }))} />
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p) => (
                  <img key={p.id} src={mediaUrl({ id: p.media_id, storage: p.storage, url: p.url })} alt="" className="aspect-[4/3] rounded-md object-cover" />
                ))}
              </div>
            )}
          </Panel>
          {canManage && (
            <Panel title={t('assignments')}>
              <VehicleRelations
                vehicleId={id}
                services={services.map((s) => ({ id: s.id, label: t18n(s.name, locale) }))}
                instructors={instructors.map((i) => ({ id: i.id, label: t18n(i.name, locale) }))}
                selectedServices={vs.map((x) => x.service_id)}
                assigned={iv.map((x) => ({ id: x.instructor_id, primary: x.is_primary }))}
              />
            </Panel>
          )}
          <Panel title={t('conditionReports')}>
            {reports.length ? (
              <ul className="grid gap-3 text-sm">
                {reports.map((r) => (
                  <li key={r.id} className="rounded-md border border-border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={r.severity === 'critical' || r.severity === 'major' ? 'danger' : 'warning'}>{t(`severity.${r.severity}`)}</Badge>
                      <Badge variant={r.status === 'resolved' ? 'success' : 'outline'}>{t(`reportStatus.${r.status}`)}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(r.created_at, locale)} · {r.reporter ?? '—'}
                      </span>
                    </div>
                    <p className="mt-2">{r.description}</p>
                    {r.resolution_note && <p className="mt-1 text-xs text-muted-foreground">{r.resolution_note}</p>}
                    {canManage && r.status !== 'resolved' && <ResolveReport reportId={r.id} />}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noReports')}</p>
            )}
          </Panel>
          <Panel title={t('downtime')} actions={<Link href={`/admin/calendar?group=vehicle&resource=${id}`} className="text-sm underline">{t('blockInCalendar')}</Link>}>
            {downtime.length ? (
              <ul className="grid gap-2 text-sm">
                {downtime.map((d) => (
                  <li key={d.id}>
                    {formatDateTime(d.starts_at, locale)} – {formatDateTime(d.ends_at, locale)} · {t(`kinds.${d.kind}`)} {d.reason ? `· ${d.reason}` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noDowntime')}</p>
            )}
          </Panel>
        </div>
      </div>
      <div className="mt-6">
        <ResourceSection resource="maintenance" locale={locale} canEdit={canManage} where={{ column: 'vehicle_id', value: id }} defaults={{ vehicle_id: id }} />
      </div>
    </>
  );
}
