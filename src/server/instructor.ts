import 'server-only';
import { sql } from './db';
import { DomainError } from './errors';
import { notifyStaff } from './notifications/service';
import type { I18nText } from '@/lib/i18n-text';
import { localToUtc, addDays, toLocalDate } from '@/lib/time';

/** Start of a local (Asia/Tbilisi) calendar day as an instant. */
const dayStart = (localDate: string) => new Date(localToUtc(localDate, '00:00'));

export interface InstructorLesson {
  id: string;
  reference: string;
  starts_at: Date;
  ends_at: Date;
  status: string;
  transmission: 'manual' | 'automatic';
  checked_in_at: Date | null;
  customer_notes: string | null;
  service: I18nText;
  is_mock_exam: boolean;
  location: I18nText;
  vehicle_id: string;
  vehicle: string;
  vehicle_code: string;
  plate: string | null;
  student_id: string | null;
  student_name: string | null;
  student_phone: string | null;
  has_feedback: boolean;
  has_exam: boolean;
}

// Built per query (not at module load) so that importing this module never needs a database connection.
const lessonColumns = () => sql`
  b.id, b.reference, b.starts_at, b.ends_at, b.status, b.transmission, b.checked_in_at, b.customer_notes,
  s.name as service, s.is_mock_exam, l.name as location, b.vehicle_id, v.brand || ' ' || v.model as vehicle, v.code as vehicle_code, v.license_plate as plate,
  st.id as student_id, st.full_name as student_name, st.phone as student_phone,
  exists (select 1 from lesson_feedback f where f.booking_id = b.id) as has_feedback,
  exists (select 1 from mock_exam_results r where r.booking_id = b.id) as has_exam
`;

const lessonJoins = () => sql`
  join services s on s.id = b.service_id
  join training_locations l on l.id = b.location_id
  join vehicles v on v.id = b.vehicle_id
  left join students st on st.id = b.student_id
`;

/** Lessons of one instructor in [fromDate, toDate] (local dates, inclusive). Holds and expired rows are excluded. */
export async function instructorLessons(instructorId: string, fromDate: string, toDate: string) {
  const from = dayStart(fromDate);
  const to = dayStart(addDays(toDate, 1));
  return sql<InstructorLesson[]>`
    select ${lessonColumns()} from bookings b ${lessonJoins()}
    where b.instructor_id = ${instructorId} and b.status not in ('hold', 'expired')
      and b.starts_at >= ${from} and b.starts_at < ${to}
    order by b.starts_at
  `;
}

export async function instructorLesson(instructorId: string, bookingId: string) {
  const rows = await sql<InstructorLesson[]>`
    select ${lessonColumns()} from bookings b ${lessonJoins()}
    where b.id = ${bookingId} and b.instructor_id = ${instructorId} and b.status not in ('hold', 'expired')
  `;
  return rows[0] ?? null;
}

export async function instructorStats(instructorId: string) {
  const today = toLocalDate(new Date());
  const monthStart = `${today.slice(0, 8)}01`;
  const rows = await sql<{ today: number; upcoming: number; month_completed: number; month_hours: number; month_no_show: number; pending_feedback: number }[]>`
    select
      count(*) filter (where b.starts_at >= ${dayStart(today)} and b.starts_at < ${dayStart(addDays(today, 1))} and b.status in ('pending', 'confirmed', 'in_progress', 'completed'))::int as today,
      count(*) filter (where b.starts_at >= now() and b.status in ('pending', 'confirmed'))::int as upcoming,
      count(*) filter (where b.starts_at >= ${dayStart(monthStart)} and b.status = 'completed')::int as month_completed,
      (coalesce(sum(b.duration_minutes) filter (where b.starts_at >= ${dayStart(monthStart)} and b.status = 'completed'), 0) / 60.0)::float8 as month_hours,
      count(*) filter (where b.starts_at >= ${dayStart(monthStart)} and b.status = 'no_show')::int as month_no_show,
      count(*) filter (where b.status = 'completed' and b.starts_at > now() - interval '14 days'
        and not exists (select 1 from lesson_feedback f where f.booking_id = b.id)
        and not exists (select 1 from mock_exam_results r where r.booking_id = b.id))::int as pending_feedback
    from bookings b where b.instructor_id = ${instructorId}
  `;
  return rows[0];
}

/** Students this instructor has taught or is scheduled to teach — the only students they may see. */
export async function instructorStudents(instructorId: string) {
  return sql<{ id: string; full_name: string; phone: string; lessons: number; completed: number; last_at: Date | null; next_at: Date | null; readiness: string | null }[]>`
    select st.id, st.full_name, st.phone,
      count(*)::int as lessons,
      count(*) filter (where b.status = 'completed')::int as completed,
      max(b.starts_at) filter (where b.starts_at < now()) as last_at,
      min(b.starts_at) filter (where b.starts_at >= now() and b.status in ('pending', 'confirmed')) as next_at,
      (select f.readiness from lesson_feedback f where f.student_id = st.id and f.readiness is not null order by f.created_at desc limit 1) as readiness
    from bookings b join students st on st.id = b.student_id
    where b.instructor_id = ${instructorId} and b.status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show') and st.anonymized_at is null
    group by st.id order by max(b.starts_at) desc
    limit 300
  `;
}

export async function assertInstructorStudent(instructorId: string, studentId: string) {
  const rows = await sql`
    select 1 from bookings where instructor_id = ${instructorId} and student_id = ${studentId}
      and status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show') limit 1
  `;
  if (!rows.length) throw new DomainError('not_found');
}

/** Learning history of a student, for an instructor who teaches them (all instructors' notes, staff-internal included). */
export async function studentHistoryForInstructor(instructorId: string, studentId: string) {
  await assertInstructorStudent(instructorId, studentId);
  const [student, lessons, feedback, skills, exams] = await Promise.all([
    sql<{ id: string; full_name: string; phone: string; preferred_transmission: string | null; preferred_locale: string }[]>`
      select id, full_name, phone, preferred_transmission, preferred_locale from students where id = ${studentId}
    `,
    sql<{ id: string; starts_at: Date; status: string; service: I18nText; instructor: I18nText }[]>`
      select b.id, b.starts_at, b.status, s.name as service, i.display_name as instructor
      from bookings b join services s on s.id = b.service_id join instructors i on i.id = b.instructor_id
      where b.student_id = ${studentId} and b.status in ('pending', 'confirmed', 'in_progress', 'completed', 'no_show')
      order by b.starts_at desc limit 50
    `,
    sql<{ booking_id: string; created_at: Date; summary: string | null; strengths: string | null; improvements: string | null; next_topics: string | null; readiness: string | null; instructor: I18nText | null }[]>`
      select f.booking_id, f.created_at, f.summary, f.strengths, f.improvements, f.next_topics, f.readiness, i.display_name as instructor
      from lesson_feedback f left join instructors i on i.id = f.instructor_id
      where f.student_id = ${studentId} order by f.created_at desc limit 20
    `,
    sql<{ key: string; name: I18nText; level: number | null }[]>`
      select sk.key, sk.name,
        (select sa.level from skill_assessments sa where sa.student_id = ${studentId} and sa.skill_key = sk.key order by sa.created_at desc limit 1) as level
      from skills sk where sk.is_active order by sk.sort_order
    `,
    sql<{ created_at: Date; outcome: string; minor_count: number; major_count: number; critical_count: number; comment: string | null }[]>`
      select created_at, outcome, minor_count, major_count, critical_count, comment from mock_exam_results where student_id = ${studentId} order by created_at desc limit 10
    `,
  ]);
  return { student: student[0], lessons, feedback, skills, exams };
}

export async function instructorVehicles(instructorId: string) {
  return sql<{ id: string; code: string; name: string; year: number | null; plate: string | null; transmission: 'manual' | 'automatic'; is_active: boolean; is_bookable: boolean; mileage_km: number; is_primary: boolean; open_reports: number }[]>`
    select v.id, v.code, v.brand || ' ' || v.model as name, v.year, v.license_plate as plate, v.transmission, v.is_active, v.is_bookable, v.mileage_km, iv.is_primary,
      (select count(*)::int from vehicle_condition_reports r where r.vehicle_id = v.id and r.status <> 'resolved') as open_reports
    from instructor_vehicles iv join vehicles v on v.id = iv.vehicle_id
    where iv.instructor_id = ${instructorId}
    order by iv.is_primary desc, v.sort_order
  `;
}

export async function instructorReports(profileId: string) {
  return sql<{ id: string; created_at: Date; severity: string; category: string; description: string; status: string; resolution_note: string | null; vehicle: string }[]>`
    select r.id, r.created_at, r.severity, r.category, r.description, r.status, r.resolution_note, v.code || ' · ' || v.brand || ' ' || v.model as vehicle
    from vehicle_condition_reports r join vehicles v on v.id = r.vehicle_id
    where r.reported_by = ${profileId} order by r.created_at desc limit 30
  `;
}

export async function reportVehicleIssue(
  instructorId: string,
  profileId: string,
  input: { vehicleId: string; bookingId: string | null; severity: 'info' | 'minor' | 'major' | 'critical'; category: string; description: string; mileageKm: number | null },
) {
  const assigned = await sql<{ name: string; mileage_km: number }[]>`
    select v.code || ' ' || v.brand || ' ' || v.model as name, v.mileage_km from instructor_vehicles iv join vehicles v on v.id = iv.vehicle_id
    where iv.instructor_id = ${instructorId} and iv.vehicle_id = ${input.vehicleId}
  `;
  if (!assigned.length) throw new DomainError('not_found');
  if (input.bookingId) {
    const own = await sql`select 1 from bookings where id = ${input.bookingId} and instructor_id = ${instructorId} and vehicle_id = ${input.vehicleId}`;
    if (!own.length) throw new DomainError('not_found');
  }
  const id = await sql.begin(async (tx) => {
    const r = await tx<{ id: string }[]>`
      insert into vehicle_condition_reports (vehicle_id, booking_id, reported_by, severity, category, description, mileage_km)
      values (${input.vehicleId}, ${input.bookingId}, ${profileId}, ${input.severity}, ${input.category}, ${input.description}, ${input.mileageKm})
      returning id
    `;
    // Odometer readings only move forward; a lower value is kept in the report but does not overwrite the vehicle.
    if (input.mileageKm !== null && input.mileageKm > assigned[0].mileage_km) {
      await tx`insert into vehicle_mileage_logs (vehicle_id, mileage_km, source, recorded_by) values (${input.vehicleId}, ${input.mileageKm}, 'instructor_report', ${profileId})`;
      await tx`update vehicles set mileage_km = ${input.mileageKm} where id = ${input.vehicleId}`;
    }
    return r[0].id;
  });
  if (input.severity === 'major' || input.severity === 'critical') {
    await notifyStaff('vehicle_issue_reported', { vehicle: assigned[0].name, severity: input.severity, description: input.description.slice(0, 200) }, ['fleet.manage'], `vehicle-issue:${id}`);
  }
  return id;
}

export async function instructorTimeOff(instructorId: string) {
  return sql<{ id: string; starts_at: Date; ends_at: Date; kind: string; status: string; reason: string | null; created_at: Date }[]>`
    select id, starts_at, ends_at, kind, status, reason, created_at from availability_exceptions
    where resource_type = 'instructor' and resource_id = ${instructorId} and ends_at > now() - interval '60 days'
    order by starts_at desc
  `;
}

/**
 * Time-off request. Always created as `requested`: it only blocks availability once a manager approves it,
 * and approval flags (never silently changes) any affected bookings.
 */
export async function requestTimeOff(instructorId: string, profileId: string, input: { from: string; to: string; kind: 'vacation' | 'sick_leave' | 'unavailable' | 'other'; reason: string | null; instructorName: string }) {
  const startsAt = dayStart(input.from);
  const endsAt = dayStart(addDays(input.to, 1));
  if (endsAt <= startsAt) throw new DomainError('validation');
  if (startsAt.getTime() < Date.now() - 86_400_000) throw new DomainError('date_in_past');
  const r = await sql<{ id: string }[]>`
    insert into availability_exceptions (resource_type, resource_id, starts_at, ends_at, kind, status, reason, created_by)
    values ('instructor', ${instructorId}, ${startsAt}, ${endsAt}, ${input.kind}, 'requested', ${input.reason}, ${profileId})
    returning id
  `;
  await notifyStaff('time_off_requested', { instructor: input.instructorName, from: input.from, to: input.to }, ['calendar.manage'], `time-off:${r[0].id}`);
  return r[0].id;
}

export async function cancelTimeOffRequest(instructorId: string, id: string) {
  const rows = await sql`delete from availability_exceptions where id = ${id} and resource_type = 'instructor' and resource_id = ${instructorId} and status = 'requested' returning id`;
  if (!rows.length) throw new DomainError('not_found');
}
