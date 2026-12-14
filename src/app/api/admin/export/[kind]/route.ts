import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/server/auth/session';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { exportCustomerData } from '@/server/crm';
import { listBookings } from '@/server/admin/bookings';
import { presetRange, rangeBounds, revenueBy, expenseBreakdown, vehicleProfitability } from '@/server/reports';
import { addDays, isValidLocalDate, localToUtc, toLocalDate } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Permission } from '@/lib/permissions';

const PERMS: Record<string, Permission> = {
  bookings: 'reports.export',
  payments: 'reports.export',
  expenses: 'reports.export',
  finance: 'reports.export',
  customers: 'customers.export',
  customer: 'customers.export',
};

function csv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v instanceof Date ? v.toISOString() : v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // Neutralize spreadsheet formula injection.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n');
}

const gel = (tetri: number) => (tetri / 100).toFixed(2);

export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const perm = PERMS[kind];
  const user = await getCurrentUser();
  if (!perm || !user || !user.mfaVerified || !user.permissions.has(perm)) return new NextResponse('Forbidden', { status: 403 });
  const sp = req.nextUrl.searchParams;
  await audit(user, `export.${kind}`, 'export', sp.get('id'));

  if (kind === 'customer') {
    const id = sp.get('id') ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse('Bad request', { status: 400 });
    const data = await exportCustomerData(id);
    return new NextResponse(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="customer-${id.slice(0, 8)}.json"` } });
  }

  let rows: Record<string, unknown>[] = [];
  const name = `${kind}-${toLocalDate(Date.now())}.csv`;
  if (kind === 'bookings') {
    const from = sp.get('from') && isValidLocalDate(sp.get('from')!) ? new Date(localToUtc(sp.get('from')!, '00:00')) : undefined;
    const to = sp.get('to') && isValidLocalDate(sp.get('to')!) ? new Date(localToUtc(addDays(sp.get('to')!, 1), '00:00')) : undefined;
    const { rows: list } = await listBookings({ q: sp.get('q') ?? undefined, status: sp.get('status') ?? undefined, from, to, vehicleId: sp.get('vehicle') || undefined, instructorId: sp.get('instructor') || undefined, limit: 10000, order: 'asc' });
    rows = list.map((b) => ({
      reference: b.reference,
      starts_at: b.starts_at,
      status: b.status,
      payment_status: b.payment_status,
      lesson: t18n(b.service_name, 'en'),
      duration_min: b.duration_minutes,
      transmission: b.transmission,
      vehicle: b.vehicle_label,
      instructor: t18n(b.instructor_name, 'en'),
      student: b.student_name,
      phone: b.student_phone,
      total_gel: gel(b.total_tetri),
      paid_gel: gel(b.paid_tetri),
      source: b.source,
    }));
  } else if (kind === 'payments') {
    rows = (await sql<Record<string, unknown>[]>`
      select p.reference, p.paid_at, p.created_at, p.purpose, p.method, p.provider, p.status, round(p.amount_tetri / 100.0, 2) as amount_gel,
        round(p.refunded_tetri / 100.0, 2) as refunded_gel, p.is_test, s.full_name as customer
      from payments p left join students s on s.id = p.student_id order by p.created_at desc limit 20000
    `) as Record<string, unknown>[];
  } else if (kind === 'expenses') {
    rows = (await sql<Record<string, unknown>[]>`
      select e.incurred_on, e.category_key, round(e.amount_tetri / 100.0, 2) as amount_gel, v.brand || ' ' || v.model || ' #' || v.code as vehicle,
        e.description, e.vendor, e.payment_method
      from expenses e left join vehicles v on v.id = e.vehicle_id order by e.incurred_on desc limit 20000
    `) as Record<string, unknown>[];
  } else if (kind === 'customers') {
    rows = (await sql<Record<string, unknown>[]>`
      select s.full_name, s.phone, s.email, s.preferred_locale, s.created_at, s.consent_marketing,
        (select count(*) from bookings b where b.student_id = s.id and b.status = 'completed') as completed_lessons
      from students s where s.anonymized_at is null order by s.created_at desc
    `) as Record<string, unknown>[];
  } else if (kind === 'finance') {
    const range = presetRange(sp.get('range') ?? undefined, { from: sp.get('from') ?? undefined, to: sp.get('to') ?? undefined });
    const { start, end } = rangeBounds(range);
    const [svc, veh, ins, exp, prof, daily] = await Promise.all([
      revenueBy(range, 'service'),
      revenueBy(range, 'vehicle'),
      revenueBy(range, 'instructor'),
      expenseBreakdown(range),
      vehicleProfitability(range),
      sql<{ day: string; amount: number }[]>`
        select (paid_at at time zone 'Asia/Tbilisi')::date::text as day, sum(amount_tetri - refunded_tetri)::int as amount
        from payments where status = 'succeeded' and not is_test and paid_at >= ${start} and paid_at < ${end} group by 1 order by 1
      `,
    ]);
    rows = [
      ...daily.map((d) => ({ section: 'daily_revenue', key: d.day, label: d.day, amount_gel: gel(d.amount) })),
      ...svc.map((r) => ({ section: 'revenue_by_lesson_type', key: r.key, label: t18n(r.label as I18nText, 'en'), amount_gel: gel(r.amount) })),
      ...veh.map((r) => ({ section: 'revenue_by_vehicle', key: r.key, label: String(r.label), amount_gel: gel(r.amount) })),
      ...ins.map((r) => ({ section: 'revenue_by_instructor', key: r.key, label: t18n(r.label as I18nText, 'en'), amount_gel: gel(r.amount) })),
      ...exp.map((r) => ({ section: 'expenses_by_category', key: r.key, label: t18n(r.name, 'en'), amount_gel: gel(r.amount) })),
      ...prof.map((r) => ({ section: 'vehicle_profitability', key: r.id, label: r.label, amount_gel: gel(r.revenue - r.expenses) })),
    ];
    rows.unshift({ section: 'note', key: 'disclaimer', label: 'Internal management report — not an official accounting or tax document', amount_gel: '' });
  }
  return new NextResponse(csv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } });
}
