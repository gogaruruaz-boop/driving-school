import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { PageHeader, Panel } from '@/components/admin/ui';
import { InlineResourceForm } from '@/components/admin/fleet-ui';
import { InstructorAccount, InstructorPhoto, InstructorRelations } from '@/components/admin/instructor-ui';
import { ScheduleEditor } from '@/components/admin/schedule-editor';
import { ExceptionRequests } from '@/components/admin/calendar-extras';
import { ExceptionList } from '@/components/admin/exception-list';
import { requirePagePermission } from '@/server/auth/guards';
import { dynamicOptions, listResource } from '@/server/admin/resources';
import { mediaUrl } from '@/server/catalog';
import { sql } from '@/server/db';
import { RESOURCES } from '@/lib/resources';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function InstructorAdminPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructors.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('admin.instructorsPage');
  const canManage = user.permissions.has('instructors.manage');
  const [rows, options, extra, services, vehicles, is, iv, schedule, exceptions] = await Promise.all([
    listResource('instructors'),
    dynamicOptions(locale),
    sql<{ email: string | null; photo_id: string | null; storage: string | null; url: string | null }[]>`
      select p.email, m.id as photo_id, m.storage, m.url from instructors i left join profiles p on p.id = i.profile_id left join media_files m on m.id = i.photo_media_id where i.id = ${id}
    `,
    sql<{ id: string; name: I18nText }[]>`select id, name from services order by sort_order`,
    sql<{ id: string; label: string }[]>`select id, brand || ' ' || model || ' #' || code as label from vehicles where is_active order by sort_order, code`,
    sql<{ service_id: string }[]>`select service_id from instructor_services where instructor_id = ${id}`,
    sql<{ vehicle_id: string; is_primary: boolean }[]>`select vehicle_id, is_primary from instructor_vehicles where instructor_id = ${id}`,
    sql<{ weekday: number; start_time: string; end_time: string }[]>`select weekday, start_time::text, end_time::text from availability_schedules where resource_type = 'instructor' and resource_id = ${id} order by weekday, start_time`,
    sql<{ id: string; starts_at: Date; ends_at: Date; kind: string; status: string; reason: string | null }[]>`
      select id, starts_at, ends_at, kind, status, reason from availability_exceptions where resource_type = 'instructor' and resource_id = ${id} and ends_at > now() and status <> 'rejected' order by starts_at
    `,
  ]);
  const ins = rows.find((r) => r.id === id);
  if (!ins) notFound();
  const name = t18n(ins.display_name as I18nText, locale);
  const e = extra[0];
  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/instructors" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {t('back')}
          </Link>
        }
        title={name}
        actions={
          <Link href={`/admin/calendar?group=instructor&resource=${id}&view=week`} className="text-sm underline">
            {t('openCalendar')}
          </Link>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-6">
          <Panel title={t('profile')}>{canManage ? <InlineResourceForm resource="instructors" def={RESOURCES.instructors} row={ins as never} options={options} /> : <p className="text-sm text-muted-foreground">{t('readOnly')}</p>}</Panel>
          {canManage && (
            <Panel title={t('schedule')}>
              <ScheduleEditor resourceType="instructor" resourceId={id} initial={schedule.map((s) => ({ weekday: s.weekday, start: s.start_time, end: s.end_time }))} />
            </Panel>
          )}
        </div>
        <div className="grid content-start gap-6">
          <Panel title={t('photo')}>{canManage ? <InstructorPhoto instructorId={id} url={e?.photo_id ? mediaUrl({ id: e.photo_id, storage: e.storage!, url: e.url }) : null} /> : null}</Panel>
          {canManage && (
            <Panel title={t('assignments')}>
              <InstructorRelations
                instructorId={id}
                services={services.map((s) => ({ id: s.id, label: t18n(s.name, locale) }))}
                vehicles={vehicles}
                selectedServices={is.map((x) => x.service_id)}
                assigned={iv.map((x) => ({ id: x.vehicle_id, primary: x.is_primary }))}
              />
            </Panel>
          )}
          <Panel title={t('account')}>{canManage ? <InstructorAccount instructorId={id} email={e?.email ?? null} /> : <p className="text-sm">{e?.email ?? '—'}</p>}</Panel>
          <Panel title={t('requestsAndLeave')}>
            <ExceptionRequests requests={exceptions.filter((x) => x.status === 'requested').map((x) => ({ id: x.id, instructor: name, start: x.starts_at.toISOString(), end: x.ends_at.toISOString(), kind: x.kind, reason: x.reason }))} />
            <div className="mt-4">
              <ExceptionList items={exceptions.filter((x) => x.status === 'approved').map((x) => ({ id: x.id, label: name, start: x.starts_at.toISOString(), end: x.ends_at.toISOString(), kind: x.kind, status: x.status, reason: x.reason }))} />
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
