import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader, Panel } from '@/components/admin/ui';
import { ScheduleEditor } from '@/components/admin/schedule-editor';
import { ExceptionList } from '@/components/admin/exception-list';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function SchedulesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'calendar.manage');
  const t = await getTranslations('admin.schedulesPage');
  const [schedules, locations, vehicles, exceptions] = await Promise.all([
    sql<{ resource_type: string; resource_id: string | null; weekday: number; start_time: string; end_time: string }[]>`select resource_type, resource_id, weekday, start_time::text, end_time::text from availability_schedules order by weekday, start_time`,
    sql<{ id: string; name: I18nText }[]>`select id, name from training_locations where is_active order by sort_order`,
    sql<{ id: string; label: string }[]>`select id, brand || ' ' || model || ' #' || code as label from vehicles where is_active order by sort_order, code`,
    sql<{ id: string; resource_type: string; label: string | null; starts_at: Date; ends_at: Date; kind: string; status: string; reason: string | null }[]>`
      select e.id, e.resource_type,
        coalesce(v.brand || ' ' || v.model || ' #' || v.code, i.display_name->>'ka', l.name->>'ka') as label,
        e.starts_at, e.ends_at, e.kind, e.status, e.reason
      from availability_exceptions e
      left join vehicles v on e.resource_type = 'vehicle' and v.id = e.resource_id
      left join instructors i on e.resource_type = 'instructor' and i.id = e.resource_id
      left join training_locations l on e.resource_type = 'location' and l.id = e.resource_id
      where e.ends_at > now() and e.status <> 'rejected' order by e.starts_at limit 100
    `,
  ]);
  const of = (type: string, id: string | null) => schedules.filter((s) => s.resource_type === type && s.resource_id === id).map((s) => ({ weekday: s.weekday, start: s.start_time, end: s.end_time }));
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={t('business')}>
          <ScheduleEditor resourceType="business" resourceId={null} initial={of('business', null)} />
        </Panel>
        <Panel title={t('upcomingBlocks')}>
          <ExceptionList items={exceptions.map((e) => ({ id: e.id, label: e.resource_type === 'business' ? t('wholeSchool') : (e.label ?? '—'), start: e.starts_at.toISOString(), end: e.ends_at.toISOString(), kind: e.kind, status: e.status, reason: e.reason }))} />
        </Panel>
        {locations.map((l) => (
          <Panel key={l.id} title={`${t('location')}: ${t18n(l.name, locale)}`}>
            <ScheduleEditor resourceType="location" resourceId={l.id} initial={of('location', l.id)} inheritsNote={t('inheritsBusiness')} />
          </Panel>
        ))}
        {vehicles.map((v) => (
          <Panel key={v.id} title={`${t('vehicle')}: ${v.label}`}>
            <ScheduleEditor resourceType="vehicle" resourceId={v.id} initial={of('vehicle', v.id)} inheritsNote={t('inheritsBusiness')} />
          </Panel>
        ))}
      </div>
    </>
  );
}
