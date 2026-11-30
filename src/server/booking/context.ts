import 'server-only';
import type { Queryable } from '../db';
import { addDays, localToUtc } from '@/lib/time';
import type { BookingRules } from '@/lib/settings-schema';
import type { AvailabilityContext, EngineInstructor, EngineVehicle, Reservation, WeeklyWindow, ResourceType, Transmission } from './engine';

export const ACTIVE_STATUSES = ['hold', 'pending', 'confirmed', 'in_progress'] as const;

/** Loads everything the engine needs for a service and a local date range (inclusive). */
export async function loadAvailabilityContext(
  db: Queryable,
  params: { serviceId: string; fromLocal: string; toLocal: string; rules: BookingRules; now?: number },
): Promise<AvailabilityContext> {
  const from = new Date(localToUtc(addDays(params.fromLocal, -1), '00:00'));
  const to = new Date(localToUtc(addDays(params.toLocal, 2), '00:00'));

  const [locations, vehicles, instructors, schedules, exceptions, reservations] = await Promise.all([
    db<{ id: string; capacity: number }[]>`
      select l.id, l.capacity from service_locations sl
      join training_locations l on l.id = sl.location_id
      where sl.service_id = ${params.serviceId} and l.is_active
      order by sl.is_default desc, l.sort_order, l.id
    `,
    db<{ id: string; code: string; transmission: Transmission; bookable: boolean; priority: number; service_ids: string[] }[]>`
      select v.id, v.code, v.transmission, (v.is_active and v.is_bookable) as bookable, v.allocation_priority as priority,
        array(select vs.service_id from vehicle_services vs where vs.vehicle_id = v.id) as service_ids
      from vehicles v where v.is_active order by v.sort_order, v.code
    `,
    db<{ id: string; transmissions: Transmission[]; sort_order: number; service_ids: string[]; vehicle_ids: string[]; primary_vehicle_ids: string[] }[]>`
      select i.id, i.transmissions, i.sort_order,
        array(select s.service_id from instructor_services s where s.instructor_id = i.id) as service_ids,
        array(select iv.vehicle_id from instructor_vehicles iv where iv.instructor_id = i.id) as vehicle_ids,
        array(select iv.vehicle_id from instructor_vehicles iv where iv.instructor_id = i.id and iv.is_primary) as primary_vehicle_ids
      from instructors i where i.is_active order by i.sort_order, i.id
    `,
    db<{ resource_type: ResourceType; resource_id: string | null; weekday: number; start_time: string; end_time: string; valid_from: string | null; valid_to: string | null }[]>`
      select resource_type, resource_id, weekday, start_time::text, end_time::text, valid_from, valid_to
      from availability_schedules
      where (valid_to is null or valid_to >= ${addDays(params.fromLocal, -1)}::date)
        and (valid_from is null or valid_from <= ${addDays(params.toLocal, 1)}::date)
    `,
    db<{ resource_type: ResourceType; resource_id: string | null; starts_at: Date; ends_at: Date }[]>`
      select resource_type, resource_id, starts_at, ends_at from availability_exceptions
      where status = 'approved' and tstzrange(starts_at, ends_at, '[)') && tstzrange(${from}, ${to}, '[)')
    `,
    db<{ id: string; vehicle_id: string; instructor_id: string; location_id: string; student_id: string | null; starts_at: Date; ends_at: Date; block_end: Date }[]>`
      select id, vehicle_id, instructor_id, location_id, student_id, starts_at, ends_at, upper(block_range) as block_end
      from bookings
      where status in ('hold', 'pending', 'confirmed', 'in_progress')
        and (status <> 'hold' or hold_expires_at > now())
        and block_range && tstzrange(${from}, ${to}, '[)')
    `,
  ]);

  const sched: AvailabilityContext['schedules'] = { business: [], location: {}, instructor: {}, vehicle: {} };
  for (const s of schedules) {
    const w: WeeklyWindow = { weekday: s.weekday, start: s.start_time, end: s.end_time, validFrom: s.valid_from, validTo: s.valid_to };
    if (s.resource_type === 'business') sched.business.push(w);
    else (sched[s.resource_type][s.resource_id!] ??= []).push(w);
  }

  return {
    now: params.now ?? Date.now(),
    rules: params.rules,
    serviceId: params.serviceId,
    locations: locations.map((l) => ({ id: l.id, capacity: l.capacity })),
    vehicles: vehicles.map<EngineVehicle>((v) => ({
      id: v.id,
      code: v.code,
      transmission: v.transmission,
      serviceIds: v.service_ids,
      bookable: v.bookable,
      priority: v.priority,
    })),
    instructors: instructors.map<EngineInstructor>((i) => ({
      id: i.id,
      transmissions: i.transmissions,
      serviceIds: i.service_ids,
      vehicleIds: i.vehicle_ids,
      primaryVehicleIds: i.primary_vehicle_ids,
      sortOrder: i.sort_order,
    })),
    schedules: sched,
    exceptions: exceptions.map((e) => ({ resourceType: e.resource_type, resourceId: e.resource_id, start: e.starts_at.getTime(), end: e.ends_at.getTime() })),
    reservations: reservations.map<Reservation>((r) => ({
      id: r.id,
      vehicleId: r.vehicle_id,
      instructorId: r.instructor_id,
      locationId: r.location_id,
      studentId: r.student_id,
      start: r.starts_at.getTime(),
      end: r.ends_at.getTime(),
      blockEnd: r.block_end.getTime(),
    })),
  };
}

export async function findServiceByKeyOrId(db: Queryable, keyOrId: string) {
  const isUuid = /^[0-9a-f-]{36}$/i.test(keyOrId);
  const rows = await db<{ id: string; key: string; is_mock_exam: boolean; location_kind: string }[]>`
    select id, key, is_mock_exam, location_kind from services
    where is_active and ${isUuid ? db`id = ${keyOrId}` : db`(key = ${keyOrId} or slug = ${keyOrId})`}
  `;
  return rows[0] ?? null;
}

export async function findDurationPrice(db: Queryable, serviceId: string, transmission: Transmission, durationMinutes: number) {
  const rows = await db<{ id: string; price_tetri: number }[]>`
    select id, price_tetri from service_durations
    where service_id = ${serviceId} and duration_minutes = ${durationMinutes} and is_active
      and (transmission = ${transmission} or transmission is null)
    order by transmission nulls last limit 1
  `;
  return rows[0] ?? null;
}

export async function studentAllocationHistory(db: Queryable, studentId: string | null) {
  if (!studentId) return {};
  const rows = await db<{ vehicle_id: string; instructor_id: string }[]>`
    select vehicle_id, instructor_id from bookings
    where student_id = ${studentId} and status in ('confirmed', 'in_progress', 'completed')
    order by starts_at desc limit 1
  `;
  return rows[0] ? { lastVehicleId: rows[0].vehicle_id, lastInstructorId: rows[0].instructor_id } : {};
}
