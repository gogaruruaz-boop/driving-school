import 'server-only';
import { sql } from '../db';
import type { I18nText } from '@/lib/i18n-text';

export interface BookingListRow {
  id: string;
  reference: string;
  status: string;
  payment_status: string;
  payment_method: string | null;
  starts_at: Date;
  ends_at: Date;
  duration_minutes: number;
  transmission: string;
  total_tetri: number;
  paid_tetri: number;
  source: string;
  needs_attention: boolean;
  attention_reason: string | null;
  student_id: string | null;
  student_name: string | null;
  student_phone: string | null;
  service_name: I18nText;
  vehicle_label: string;
  vehicle_id: string;
  vehicle_color: string;
  instructor_id: string;
  instructor_name: I18nText;
  instructor_color: string;
  location_id: string;
  location_name: I18nText;
}

export interface BookingFilters {
  q?: string;
  status?: string;
  from?: Date;
  to?: Date;
  vehicleId?: string;
  instructorId?: string;
  studentId?: string;
  attention?: boolean;
  limit?: number;
  offset?: number;
  order?: 'asc' | 'desc';
}

export async function listBookings(f: BookingFilters): Promise<{ rows: BookingListRow[]; total: number }> {
  const q = f.q?.trim();
  const where = sql`
    b.status not in ('expired')
    ${f.status ? (f.status === 'active' ? sql`and b.status in ('pending', 'confirmed', 'in_progress')` : sql`and b.status = ${f.status}`) : sql`and b.status <> 'hold'`}
    ${f.from ? sql`and b.starts_at >= ${f.from}` : sql``}
    ${f.to ? sql`and b.starts_at < ${f.to}` : sql``}
    ${f.vehicleId ? sql`and b.vehicle_id = ${f.vehicleId}` : sql``}
    ${f.instructorId ? sql`and b.instructor_id = ${f.instructorId}` : sql``}
    ${f.studentId ? sql`and b.student_id = ${f.studentId}` : sql``}
    ${f.attention ? sql`and b.needs_attention` : sql``}
    ${q ? sql`and (b.reference ilike ${'%' + q + '%'} or st.full_name ilike ${'%' + q + '%'} or st.phone like ${'%' + q.replace(/\D/g, '') + '%'})` : sql``}
  `;
  const [rows, count] = await Promise.all([
    sql<BookingListRow[]>`
      select b.id, b.reference, b.status, b.payment_status, b.payment_method, b.starts_at, b.ends_at, b.duration_minutes, b.transmission,
        b.total_tetri, b.paid_tetri, b.source, b.needs_attention, b.attention_reason, b.student_id,
        st.full_name as student_name, st.phone as student_phone, s.name as service_name,
        v.brand || ' ' || v.model || ' #' || v.code as vehicle_label, v.id as vehicle_id, v.calendar_color as vehicle_color,
        i.id as instructor_id, i.display_name as instructor_name, i.calendar_color as instructor_color,
        l.id as location_id, l.name as location_name
      from bookings b
      left join students st on st.id = b.student_id
      join services s on s.id = b.service_id
      join vehicles v on v.id = b.vehicle_id
      join instructors i on i.id = b.instructor_id
      join training_locations l on l.id = b.location_id
      where ${where}
      order by b.starts_at ${f.order === 'desc' ? sql`desc` : sql`asc`}
      limit ${f.limit ?? 50} offset ${f.offset ?? 0}
    `,
    sql<{ n: number }[]>`select count(*)::int as n from bookings b left join students st on st.id = b.student_id where ${where}`,
  ]);
  return { rows, total: count[0].n };
}

export async function getBookingDetail(id: string) {
  const rows = await sql<(BookingListRow & {
    service_id: string;
    group_id: string | null;
    price_tetri: number;
    discount_tetri: number;
    refunded_tetri: number;
    pricing: { lines?: { kind: string; amount: number; code?: string; name?: I18nText; points?: number }[] };
    customer_notes: string | null;
    internal_notes: string | null;
    created_at: Date;
    confirmed_at: Date | null;
    checked_in_at: Date | null;
    cancelled_at: Date | null;
    cancellation_reason: string | null;
    late_cancellation: boolean;
    reschedule_count: number;
    utm: Record<string, string> | null;
    student_email: string | null;
    vehicle_preference: string;
    instructor_preference: string;
    locale: string;
    is_mock_exam: boolean;
  })[]>`
    select b.*, st.full_name as student_name, st.phone as student_phone, st.email as student_email, s.name as service_name, s.is_mock_exam,
      v.brand || ' ' || v.model || ' #' || v.code as vehicle_label, v.calendar_color as vehicle_color,
      i.display_name as instructor_name, i.calendar_color as instructor_color, l.name as location_name
    from bookings b
    left join students st on st.id = b.student_id
    join services s on s.id = b.service_id
    join vehicles v on v.id = b.vehicle_id
    join instructors i on i.id = b.instructor_id
    join training_locations l on l.id = b.location_id
    where b.id = ${id}
  `;
  if (!rows.length) return null;
  const [events, payments] = await Promise.all([
    sql<{ id: string; type: string; actor_role: string | null; actor_name: string | null; data: Record<string, unknown>; created_at: Date }[]>`
      select e.id, e.type, e.actor_role, p.full_name as actor_name, e.data, e.created_at
      from booking_events e left join profiles p on p.id = e.actor_id where e.booking_id = ${id} order by e.created_at
    `,
    sql<{ id: string; reference: string; method: string; provider: string; status: string; amount_tetri: number; refunded_tetri: number; allocated: number; paid_at: Date | null; is_test: boolean }[]>`
      select p.id, p.reference, p.method, p.provider, p.status, p.amount_tetri, p.refunded_tetri, a.amount_tetri as allocated, p.paid_at, p.is_test
      from payment_allocations a join payments p on p.id = a.payment_id where a.booking_id = ${id} order by p.created_at
    `,
  ]);
  return { booking: rows[0], events, payments };
}
