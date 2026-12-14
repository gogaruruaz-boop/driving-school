import 'server-only';
import { sql } from '../db';
import type { I18nText } from '@/lib/i18n-text';

export interface CalendarEvent {
  id: string;
  reference: string;
  status: string;
  paymentStatus: string;
  start: string;
  end: string;
  vehicleId: string;
  instructorId: string;
  locationId: string;
  studentName: string | null;
  serviceName: I18nText;
  transmission: string;
  needsAttention: boolean;
}

export interface CalendarBlock {
  id: string;
  resourceType: 'business' | 'vehicle' | 'instructor' | 'location';
  resourceId: string | null;
  start: string;
  end: string;
  kind: string;
  status: string;
  reason: string | null;
}

export async function calendarData(from: Date, to: Date, includeCancelled: boolean) {
  const [events, blocks, schedules] = await Promise.all([
    sql<{ id: string; reference: string; status: string; payment_status: string; starts_at: Date; ends_at: Date; vehicle_id: string; instructor_id: string; location_id: string; student_name: string | null; service_name: I18nText; transmission: string; needs_attention: boolean }[]>`
      select b.id, b.reference, b.status, b.payment_status, b.starts_at, b.ends_at, b.vehicle_id, b.instructor_id, b.location_id,
        st.full_name as student_name, s.name as service_name, b.transmission, b.needs_attention
      from bookings b left join students st on st.id = b.student_id join services s on s.id = b.service_id
      where b.starts_at < ${to} and b.ends_at > ${from}
        and (b.status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show') or (b.status = 'hold' and b.hold_expires_at > now())
          ${includeCancelled ? sql`or b.status = 'cancelled'` : sql``})
      order by b.starts_at
    `,
    sql<{ id: string; resource_type: CalendarBlock['resourceType']; resource_id: string | null; starts_at: Date; ends_at: Date; kind: string; status: string; reason: string | null }[]>`
      select id, resource_type, resource_id, starts_at, ends_at, kind, status, reason from availability_exceptions
      where starts_at < ${to} and ends_at > ${from} and status <> 'rejected' order by starts_at
    `,
    sql<{ resource_type: string; resource_id: string | null; weekday: number; start_time: string; end_time: string }[]>`
      select resource_type, resource_id, weekday, start_time::text, end_time::text from availability_schedules
    `,
  ]);
  return {
    events: events.map<CalendarEvent>((e) => ({
      id: e.id,
      reference: e.reference,
      status: e.status,
      paymentStatus: e.payment_status,
      start: e.starts_at.toISOString(),
      end: e.ends_at.toISOString(),
      vehicleId: e.vehicle_id,
      instructorId: e.instructor_id,
      locationId: e.location_id,
      studentName: e.student_name,
      serviceName: e.service_name,
      transmission: e.transmission,
      needsAttention: e.needs_attention,
    })),
    blocks: blocks.map<CalendarBlock>((b) => ({ id: b.id, resourceType: b.resource_type, resourceId: b.resource_id, start: b.starts_at.toISOString(), end: b.ends_at.toISOString(), kind: b.kind, status: b.status, reason: b.reason })),
    schedules,
  };
}
