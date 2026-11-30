import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Panel } from '@/components/admin/ui';
import { Badge } from '@/components/ui/badge';
import { ScheduleEditor } from '@/components/admin/schedule-editor';
import { CancelTimeOffButton, TimeOffForm } from '@/components/instructor/instructor-ui';
import { requirePagePermission } from '@/server/auth/guards';
import { instructorTimeOff } from '@/server/instructor';
import { sql } from '@/server/db';
import { addDays, formatDate, toLocalDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

const STATUS_VARIANT = { requested: 'warning', approved: 'success', rejected: 'danger' } as const;

export default async function InstructorAvailability({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal');
  const t = await getTranslations('instructorPortal');
  const id = user.instructorId!;
  const [requests, inst, windows] = await Promise.all([
    instructorTimeOff(id),
    sql<{ can_manage_availability: boolean }[]>`select can_manage_availability from instructors where id = ${id}`,
    sql<{ weekday: number; start: string; end: string }[]>`
      select weekday, to_char(start_time, 'HH24:MI') as start, to_char(end_time, 'HH24:MI') as end
      from availability_schedules where resource_type = 'instructor' and resource_id = ${id} order by weekday, start_time
    `,
  ]);
  const canEdit = inst[0]?.can_manage_availability && user.permissions.has('instructor.availability');
  return (
    <div className="grid gap-6">
      <h1 className="text-xl font-semibold">{t('availability.title')}</h1>
      <Panel title={t('timeOff.title')}>
        <TimeOffForm today={toLocalDate(new Date())} />
      </Panel>
      <Panel title={t('timeOff.history')}>
        {requests.length ? (
          <ul className="divide-y divide-border text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {formatDate(r.starts_at, locale)} – {formatDate(addDays(toLocalDate(r.ends_at), -1), locale)} · {t(`timeOff.kinds.${r.kind}` as never)}
                  {r.reason ? <span className="text-muted-foreground"> · {r.reason}</span> : null}
                </span>
                <span className="flex items-center gap-2">
                  <Badge variant={STATUS_VARIANT[r.status as keyof typeof STATUS_VARIANT] ?? 'neutral'}>{t(`timeOff.statuses.${r.status}` as never)}</Badge>
                  {r.status === 'requested' && <CancelTimeOffButton id={r.id} />}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('timeOff.none')}</p>
        )}
      </Panel>
      <Panel title={t('availability.weekly')}>
        {canEdit ? (
          <ScheduleEditor resourceType="instructor" resourceId={id} initial={windows} inheritsNote={t('availability.editHint')} />
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">{t('availability.readOnly')}</p>
            <ul className="grid gap-1 text-sm">
              {windows.length ? (
                windows.map((w, i) => (
                  <li key={i} className="tabular-nums">
                    {t(`availability.weekday${w.weekday}` as never)}: {w.start}–{w.end}
                  </li>
                ))
              ) : (
                <li className="text-muted-foreground">{t('availability.businessHours')}</li>
              )}
            </ul>
          </>
        )}
      </Panel>
    </div>
  );
}
