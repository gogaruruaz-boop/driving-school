import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader, Panel } from '@/components/admin/ui';
import { MasterCalendar } from '@/components/admin/master-calendar';
import { CalendarFeeds, ExceptionRequests } from '@/components/admin/calendar-extras';
import { requirePagePermission } from '@/server/auth/guards';
import { calendarData } from '@/server/admin/calendar';
import { adminOptions } from '@/server/admin/options';
import { sql } from '@/server/db';
import { addDays, daysInMonth, isValidLocalDate, isoWeekday, localToUtc, timeToMinutes, toLocalDate } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function CalendarPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'calendar.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.calendar');
  const view = (['day', 'week', 'month'].includes(sp.view ?? '') ? sp.view : 'day') as 'day' | 'week' | 'month';
  const group = (['vehicle', 'instructor', 'location'].includes(sp.group ?? '') ? sp.group : 'vehicle') as 'vehicle' | 'instructor' | 'location';
  const date = sp.date && isValidLocalDate(sp.date) ? sp.date : toLocalDate(Date.now());
  const from = view === 'day' ? date : view === 'week' ? addDays(date, -(isoWeekday(date) - 1)) : `${date.slice(0, 7)}-01`;
  const to = view === 'day' ? date : view === 'week' ? addDays(from, 6) : addDays(from, daysInMonth(from) - 1);
  const opts = await adminOptions();
  const data = await calendarData(new Date(localToUtc(from, '00:00')), new Date(localToUtc(addDays(to, 1), '00:00')), sp.cancelled === '1');
  const business = data.schedules.filter((s) => s.resource_type === 'business');
  const startH = business.length ? Math.floor(Math.min(...business.map((s) => timeToMinutes(s.start_time))) / 60) : 8;
  const endH = business.length ? Math.ceil(Math.max(...business.map((s) => timeToMinutes(s.end_time))) / 60) : 21;
  const [feeds, requests] = await Promise.all([
    user.permissions.has('calendar.manage')
      ? sql<{ id: string; scope: string; label: string | null; created_at: Date }[]>`select id, scope, label, created_at from calendar_feeds where revoked_at is null order by created_at desc`
      : Promise.resolve([]),
    user.permissions.has('calendar.manage')
      ? sql<{ id: string; instructor: I18nText; starts_at: Date; ends_at: Date; kind: string; reason: string | null }[]>`
          select e.id, i.display_name as instructor, e.starts_at, e.ends_at, e.kind, e.reason from availability_exceptions e
          join instructors i on i.id = e.resource_id where e.resource_type = 'instructor' and e.status = 'requested' order by e.starts_at`
      : Promise.resolve([]),
  ]);
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <MasterCalendar
        view={view}
        date={date}
        group={group}
        resourceFilter={sp.resource ?? null}
        includeCancelled={sp.cancelled === '1'}
        resources={{
          vehicle: opts.vehicles.filter((v) => v.is_active).map((v) => ({ id: v.id, label: v.label, color: v.calendar_color })),
          instructor: opts.instructors.filter((i) => i.is_active).map((i) => ({ id: i.id, label: t18n(i.name, locale), color: i.calendar_color })),
          location: opts.locations.map((l, i) => ({ id: l.id, label: `${t18n(l.name, locale)} (${l.capacity})`, color: ['#64748b', '#0f766e', '#7c3aed'][i % 3] })),
        }}
        events={data.events}
        blocks={data.blocks}
        hours={{ start: Math.max(0, startH - 1), end: Math.min(24, endH + 1) }}
        canManage={user.permissions.has('bookings.manage')}
      />
      {user.permissions.has('calendar.manage') && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Panel title={t('requestsTitle')}>
            <ExceptionRequests requests={requests.map((r) => ({ id: r.id, instructor: t18n(r.instructor, locale), start: r.starts_at.toISOString(), end: r.ends_at.toISOString(), kind: r.kind, reason: r.reason }))} />
          </Panel>
          <Panel title={t('feedsTitle')}>
            <CalendarFeeds
              feeds={feeds.map((f) => ({ id: f.id, scope: f.scope, label: f.label, createdAt: f.created_at.toISOString() }))}
              vehicles={opts.vehicles.map((v) => ({ id: v.id, label: v.label }))}
              instructors={opts.instructors.map((i) => ({ id: i.id, label: t18n(i.name, locale) }))}
            />
          </Panel>
        </div>
      )}
    </>
  );
}
