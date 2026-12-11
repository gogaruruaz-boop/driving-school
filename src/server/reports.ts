import 'server-only';
import { sql } from './db';
import { addDays, daysBetween, isoWeekday, localToUtc, timeToMinutes, toLocalDate } from '@/lib/time';
import type { I18nText } from '@/lib/i18n-text';

/**
 * Management reporting (NOT official accounting). Definitions used across the dashboard and reports:
 *  - Confirmed revenue: succeeded real payments (test payments excluded), net of refunds, by payment date.
 *  - Refunds: succeeded refunds by processing date.
 *  - Expenses: recorded expenses by date incurred.
 *  - Operating profit estimate: confirmed revenue − expenses.
 *  - Outstanding: unpaid amounts of past (delivered or no-show) lessons.
 */

export interface Range {
  from: string; // local date inclusive
  to: string; // local date inclusive
}

export function rangeBounds(r: Range) {
  return { start: new Date(localToUtc(r.from, '00:00')), end: new Date(localToUtc(addDays(r.to, 1), '00:00')) };
}

export function presetRange(preset: string | undefined, custom?: { from?: string; to?: string }): Range & { preset: string } {
  const today = toLocalDate(Date.now());
  switch (preset) {
    case 'today':
      return { from: today, to: today, preset };
    case '7d':
      return { from: addDays(today, -6), to: today, preset };
    case 'month':
      return { from: `${today.slice(0, 7)}-01`, to: today, preset };
    case 'custom':
      if (custom?.from && custom?.to && custom.from <= custom.to) return { from: custom.from, to: custom.to, preset };
      return { from: addDays(today, -29), to: today, preset: '30d' };
    case '90d':
      return { from: addDays(today, -89), to: today, preset };
    default:
      return { from: addDays(today, -29), to: today, preset: '30d' };
  }
}

const n = (v: unknown) => Number(v ?? 0);

export async function revenueBetween(start: Date, end: Date) {
  const r = await sql<{ gross: number; refunded: number }[]>`
    select coalesce(sum(amount_tetri), 0)::int as gross,
      coalesce((select sum(rf.amount_tetri) from refunds rf join payments p2 on p2.id = rf.payment_id
        where rf.status = 'succeeded' and not p2.is_test and rf.processed_at >= ${start} and rf.processed_at < ${end}), 0)::int as refunded
    from payments where status = 'succeeded' and not is_test and paid_at >= ${start} and paid_at < ${end}
  `;
  return { gross: n(r[0].gross), refunded: n(r[0].refunded), net: n(r[0].gross) - n(r[0].refunded) };
}

export async function dashboardKpis(range: Range) {
  const { start, end } = rangeBounds(range);
  const today = toLocalDate(Date.now());
  const todayB = rangeBounds({ from: today, to: today });
  const weekB = rangeBounds({ from: addDays(today, -6), to: today });
  const monthB = rangeBounds({ from: `${today.slice(0, 7)}-01`, to: today });

  const [revRange, revToday, revWeek, revMonth, expenses, lessons, customers, funnel, outstanding, packages, upcoming, todayCount, attention] = await Promise.all([
    revenueBetween(start, end),
    revenueBetween(todayB.start, todayB.end),
    revenueBetween(weekB.start, weekB.end),
    revenueBetween(monthB.start, monthB.end),
    sql<{ total: number }[]>`select coalesce(sum(amount_tetri), 0)::int as total from expenses where incurred_on between ${range.from}::date and ${range.to}::date`,
    sql<{ status: string; count: number }[]>`
      select status, count(*)::int as count from bookings where starts_at >= ${start} and starts_at < ${end}
        and status in ('confirmed', 'in_progress', 'completed', 'cancelled', 'no_show', 'pending') group by status
    `,
    sql<{ new_customers: number; returning: number }[]>`
      select
        (select count(*)::int from students where created_at >= ${start} and created_at < ${end} and anonymized_at is null) as new_customers,
        (select count(distinct b.student_id)::int from bookings b
          where b.starts_at >= ${start} and b.starts_at < ${end} and b.status in ('confirmed', 'in_progress', 'completed')
            and exists (select 1 from bookings p where p.student_id = b.student_id and p.status = 'completed' and p.starts_at < ${start})) as returning
    `,
    sql<{ started: number; confirmed: number }[]>`
      select count(distinct group_id)::int as started,
        count(distinct group_id) filter (where status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show') or (status = 'cancelled' and confirmed_at is not null))::int as confirmed
      from bookings where created_at >= ${start} and created_at < ${end} and source in ('web', 'portal', 'campaign')
    `,
    sql<{ amount: number; count: number }[]>`
      select coalesce(sum(total_tetri - paid_tetri), 0)::int as amount, count(*)::int as count from bookings
      where status in ('completed', 'no_show', 'in_progress') and payment_status in ('unpaid', 'partially_paid') and total_tetri > paid_tetri
    `,
    sql<{ count: number; amount: number }[]>`
      select count(*)::int as count, coalesce(sum(amount_tetri - refunded_tetri), 0)::int as amount from payments
      where purpose = 'package' and status = 'succeeded' and not is_test and paid_at >= ${start} and paid_at < ${end}
    `,
    sql<{ count: number }[]>`select count(*)::int as count from bookings where starts_at >= now() and starts_at < now() + interval '7 days' and status in ('pending', 'confirmed')`,
    sql<{ count: number }[]>`select count(*)::int as count from bookings where starts_at >= ${todayB.start} and starts_at < ${todayB.end} and status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show')`,
    sql<{ count: number }[]>`select count(*)::int as count from bookings where needs_attention and status in ('pending', 'confirmed', 'hold')`,
  ]);
  const by = Object.fromEntries(lessons.map((l) => [l.status, l.count]));
  return {
    revenue: { range: revRange, today: revToday, week: revWeek, month: revMonth },
    expenses: n(expenses[0].total),
    profitEstimate: revRange.net - n(expenses[0].total),
    lessons: { completed: by.completed ?? 0, cancelled: by.cancelled ?? 0, noShow: by.no_show ?? 0, scheduled: (by.confirmed ?? 0) + (by.pending ?? 0) + (by.in_progress ?? 0) },
    customers: { new: customers[0].new_customers, returning: customers[0].returning },
    conversion: { started: funnel[0].started, confirmed: funnel[0].confirmed, rate: funnel[0].started ? funnel[0].confirmed / funnel[0].started : null },
    outstanding: { amount: n(outstanding[0].amount), count: outstanding[0].count },
    packages: { count: packages[0].count, amount: n(packages[0].amount) },
    upcomingWeek: upcoming[0].count,
    todayCount: todayCount[0].count,
    needsAttention: attention[0].count,
  };
}

export async function revenueSeries(range: Range) {
  const { start, end } = rangeBounds(range);
  const rows = await sql<{ day: string; amount: number }[]>`
    select (paid_at at time zone 'Asia/Tbilisi')::date::text as day, coalesce(sum(amount_tetri - refunded_tetri), 0)::int as amount
    from payments where status = 'succeeded' and not is_test and paid_at >= ${start} and paid_at < ${end}
    group by 1 order by 1
  `;
  const exp = await sql<{ day: string; amount: number }[]>`
    select incurred_on::text as day, sum(amount_tetri)::int as amount from expenses
    where incurred_on between ${range.from}::date and ${range.to}::date group by 1
  `;
  const map = new Map(rows.map((r) => [r.day, n(r.amount)]));
  const emap = new Map(exp.map((r) => [r.day, n(r.amount)]));
  const out: { day: string; revenue: number; expenses: number }[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) out.push({ day: d, revenue: map.get(d) ?? 0, expenses: emap.get(d) ?? 0 });
  return out;
}

/** Cash received for lessons (payment allocations) grouped by a booking attribute. */
export async function revenueBy(range: Range, dimension: 'service' | 'transmission' | 'vehicle' | 'instructor') {
  const { start, end } = rangeBounds(range);
  const rows = await sql<{ key: string; label: I18nText | string; amount: number }[]>`
    select ${dimension === 'service' ? sql`s.id::text` : dimension === 'transmission' ? sql`b.transmission` : dimension === 'vehicle' ? sql`v.id::text` : sql`i.id::text`} as key,
      ${dimension === 'service' ? sql`s.name` : dimension === 'transmission' ? sql`to_jsonb(b.transmission)` : dimension === 'vehicle' ? sql`to_jsonb(v.brand || ' ' || v.model || ' #' || v.code)` : sql`i.display_name`} as label,
      coalesce(sum(a.amount_tetri - round(a.amount_tetri::numeric * p.refunded_tetri / p.amount_tetri)), 0)::int as amount
    from payment_allocations a
    join payments p on p.id = a.payment_id
    join bookings b on b.id = a.booking_id
    join services s on s.id = b.service_id
    join vehicles v on v.id = b.vehicle_id
    join instructors i on i.id = b.instructor_id
    where p.status = 'succeeded' and not p.is_test and p.paid_at >= ${start} and p.paid_at < ${end}
    group by 1, 2 order by 3 desc
  `;
  return rows.map((r) => ({ key: r.key, label: r.label, amount: n(r.amount) }));
}

export async function unallocatedRevenue(range: Range) {
  const { start, end } = rangeBounds(range);
  const r = await sql<{ purpose: string; amount: number }[]>`
    select purpose, coalesce(sum(amount_tetri - refunded_tetri), 0)::int as amount from payments
    where status = 'succeeded' and not is_test and paid_at >= ${start} and paid_at < ${end} and purpose in ('package', 'gift_certificate', 'other')
    group by 1
  `;
  return Object.fromEntries(r.map((x) => [x.purpose, n(x.amount)])) as Record<string, number>;
}

export async function peakHours(range: Range) {
  const { start, end } = rangeBounds(range);
  return sql<{ hour: number; count: number }[]>`
    select extract(hour from starts_at at time zone 'Asia/Tbilisi')::int as hour, count(*)::int as count
    from bookings where starts_at >= ${start} and starts_at < ${end} and status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show')
    group by 1 order by 1
  `;
}

/** Utilization = booked minutes ÷ available minutes (weekly schedules; maintenance and leave subtracted). */
export async function utilization(range: Range) {
  const { start, end } = rangeBounds(range);
  const days = daysBetween(range.from, range.to) + 1;
  const [schedules, booked, exceptions, vehicles, instructors] = await Promise.all([
    sql<{ resource_type: string; resource_id: string | null; weekday: number; start_time: string; end_time: string }[]>`select resource_type, resource_id, weekday, start_time::text, end_time::text from availability_schedules`,
    sql<{ vehicle_id: string; instructor_id: string; minutes: number }[]>`
      select vehicle_id, instructor_id, sum(duration_minutes)::int as minutes from bookings
      where starts_at >= ${start} and starts_at < ${end} and status in ('confirmed', 'in_progress', 'completed', 'no_show', 'pending')
      group by 1, 2
    `,
    sql<{ resource_type: string; resource_id: string; minutes: number }[]>`
      select resource_type, resource_id::text,
        sum(extract(epoch from (least(ends_at, ${end}) - greatest(starts_at, ${start}))) / 60)::int as minutes
      from availability_exceptions where status = 'approved' and resource_id is not null and starts_at < ${end} and ends_at > ${start}
      group by 1, 2
    `,
    sql<{ id: string; label: string; code: string }[]>`select id, brand || ' ' || model as label, code from vehicles where is_active order by code`,
    sql<{ id: string; name: I18nText }[]>`select id, display_name as name from instructors where is_active order by sort_order`,
  ]);
  const minutesFor = (type: string, id: string | null) => {
    const own = schedules.filter((s) => s.resource_type === type && s.resource_id === id);
    const src = own.length ? own : type === 'vehicle' ? schedules.filter((s) => s.resource_type === 'business') : [];
    let total = 0;
    for (let i = 0; i < days; i++) {
      const wd = isoWeekday(addDays(range.from, i));
      for (const w of src) if (w.weekday === wd) total += timeToMinutes(w.end_time) - timeToMinutes(w.start_time);
    }
    const ex = exceptions.find((e) => e.resource_type === type && e.resource_id === id)?.minutes ?? 0;
    return Math.max(0, total - ex);
  };
  return {
    vehicles: vehicles.map((v) => {
      const b = booked.filter((x) => x.vehicle_id === v.id).reduce((s, x) => s + x.minutes, 0);
      const avail = minutesFor('vehicle', v.id);
      return { id: v.id, label: `${v.label} #${v.code}`, booked: b, available: avail, rate: avail ? b / avail : 0 };
    }),
    instructors: instructors.map((i) => {
      const b = booked.filter((x) => x.instructor_id === i.id).reduce((s, x) => s + x.minutes, 0);
      const avail = minutesFor('instructor', i.id);
      return { id: i.id, label: i.name, booked: b, available: avail, rate: avail ? b / avail : 0 };
    }),
  };
}

export async function expenseBreakdown(range: Range) {
  return sql<{ key: string; name: I18nText; amount: number }[]>`
    select c.key, c.name, coalesce(sum(e.amount_tetri), 0)::int as amount
    from expense_categories c left join expenses e on e.category_key = c.key and e.incurred_on between ${range.from}::date and ${range.to}::date
    group by c.key, c.name, c.sort_order order by c.sort_order
  `;
}

export async function vehicleProfitability(range: Range) {
  const { start, end } = rangeBounds(range);
  return sql<{ id: string; label: string; lessons: number; revenue: number; expenses: number }[]>`
    select v.id, v.brand || ' ' || v.model || ' #' || v.code as label,
      (select count(*)::int from bookings b where b.vehicle_id = v.id and b.status = 'completed' and b.starts_at >= ${start} and b.starts_at < ${end}) as lessons,
      (select coalesce(sum(a.amount_tetri - round(a.amount_tetri::numeric * p.refunded_tetri / p.amount_tetri)), 0)::int
        from payment_allocations a join payments p on p.id = a.payment_id join bookings b on b.id = a.booking_id
        where b.vehicle_id = v.id and p.status = 'succeeded' and not p.is_test and p.paid_at >= ${start} and p.paid_at < ${end}) as revenue,
      (select coalesce(sum(e.amount_tetri), 0)::int from expenses e where e.vehicle_id = v.id and e.incurred_on between ${range.from}::date and ${range.to}::date) as expenses
    from vehicles v where v.is_active order by v.code
  `;
}

export async function costPerLesson(range: Range) {
  const { start, end } = rangeBounds(range);
  const r = await sql<{ lessons: number; expenses: number }[]>`
    select (select count(*)::int from bookings where status = 'completed' and starts_at >= ${start} and starts_at < ${end}) as lessons,
      (select coalesce(sum(amount_tetri), 0)::int from expenses where incurred_on between ${range.from}::date and ${range.to}::date) as expenses
  `;
  return { lessons: r[0].lessons, expenses: n(r[0].expenses), perLesson: r[0].lessons ? Math.round(n(r[0].expenses) / r[0].lessons) : null };
}

export async function monthlyRevenue(months = 12) {
  return sql<{ month: string; revenue: number; expenses: number }[]>`
    with m as (select generate_series(date_trunc('month', (now() at time zone 'Asia/Tbilisi')) - make_interval(months => ${months - 1}),
      date_trunc('month', (now() at time zone 'Asia/Tbilisi')), interval '1 month')::date as month)
    select to_char(m.month, 'YYYY-MM') as month,
      coalesce((select sum(amount_tetri - refunded_tetri) from payments p where p.status = 'succeeded' and not p.is_test
        and date_trunc('month', p.paid_at at time zone 'Asia/Tbilisi')::date = m.month), 0)::int as revenue,
      coalesce((select sum(amount_tetri) from expenses e where date_trunc('month', e.incurred_on)::date = m.month), 0)::int as expenses
    from m order by m.month
  `;
}
