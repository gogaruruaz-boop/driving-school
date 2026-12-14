import 'server-only';
import { sql } from './db';
import { manageTokenFor } from './booking/tokens';
import type { I18nText } from '@/lib/i18n-text';

export interface StudentLesson {
  id: string;
  reference: string;
  status: string;
  payment_status: string;
  starts_at: Date;
  ends_at: Date;
  duration_minutes: number;
  transmission: 'manual' | 'automatic';
  total_tetri: number;
  service_id: string;
  service_name: I18nText;
  vehicle_id: string;
  vehicle_label: string;
  instructor_id: string;
  instructor_name: I18nText;
  location_name: I18nText;
  group_id: string | null;
  manage_token_version: number;
  has_review: boolean;
  reschedule_count: number;
  vehicle_preference: string;
  instructor_preference: string;
}

export async function studentLessons(studentId: string) {
  const rows = await sql<StudentLesson[]>`
    select b.id, b.reference, b.status, b.payment_status, b.starts_at, b.ends_at, b.duration_minutes, b.transmission, b.total_tetri,
      b.service_id, s.name as service_name, b.vehicle_id, v.brand || ' ' || v.model || ' #' || v.code as vehicle_label,
      b.instructor_id, i.display_name as instructor_name, l.name as location_name, b.group_id, b.manage_token_version,
      exists(select 1 from reviews r where r.booking_id = b.id) as has_review, b.reschedule_count, b.vehicle_preference, b.instructor_preference
    from bookings b join services s on s.id = b.service_id join vehicles v on v.id = b.vehicle_id
    join instructors i on i.id = b.instructor_id join training_locations l on l.id = b.location_id
    where b.student_id = ${studentId} and b.status not in ('hold', 'expired')
    order by b.starts_at desc
  `;
  const now = Date.now();
  return {
    upcoming: rows.filter((r) => ['pending', 'confirmed', 'in_progress'].includes(r.status) && r.ends_at.getTime() > now).reverse(),
    past: rows.filter((r) => !(['pending', 'confirmed', 'in_progress'].includes(r.status) && r.ends_at.getTime() > now)),
    manageToken: (r: StudentLesson) => (r.group_id ? manageTokenFor(r.group_id, r.manage_token_version) : null),
  };
}

export async function studentSummary(studentId: string) {
  const [s, packages, points, unread, favorites] = await Promise.all([
    sql<{ full_name: string; referral_code: string; loyalty_points: number }[]>`select full_name, referral_code, loyalty_points from students where id = ${studentId}`,
    sql<{ id: string; name: I18nText; lessons_total: number; lessons_used: number; expires_at: Date | null; status: string; service_id: string | null; duration_minutes: number }[]>`
      select pp.id, lp.name, pp.lessons_total, pp.lessons_used, pp.expires_at, pp.status, lp.service_id, lp.duration_minutes
      from package_purchases pp join lesson_packages lp on lp.id = pp.package_id where pp.student_id = ${studentId} and pp.status in ('active', 'pending_payment')
      order by pp.created_at desc
    `,
    sql<{ points: number }[]>`select coalesce(sum(points), 0)::int as points from loyalty_transactions where student_id = ${studentId}`,
    sql<{ n: number }[]>`select count(*)::int as n from notifications where student_id = ${studentId} and channel = 'in_app' and read_at is null`,
    sql<{ target_type: string; target_id: string }[]>`select target_type, target_id from favorites where student_id = ${studentId}`,
  ]);
  return { student: s[0], packages, points: points[0].points, unread: unread[0].n, favorites };
}

export async function studentProgress(studentId: string) {
  const [skills, latest, feedback, mock] = await Promise.all([
    sql<{ key: string; name: I18nText; level: number | null; assessed_at: Date | null; count: number }[]>`
      select sk.key, sk.name,
        (select sa.level from skill_assessments sa where sa.student_id = ${studentId} and sa.skill_key = sk.key order by sa.created_at desc limit 1) as level,
        (select max(sa.created_at) from skill_assessments sa where sa.student_id = ${studentId} and sa.skill_key = sk.key) as assessed_at,
        (select count(*)::int from skill_assessments sa where sa.student_id = ${studentId} and sa.skill_key = sk.key) as count
      from skills sk where sk.is_active order by sk.sort_order
    `,
    sql<{ readiness: string | null; created_at: Date }[]>`select readiness, created_at from lesson_feedback where student_id = ${studentId} and visible_to_student and readiness is not null order by created_at desc limit 1`,
    sql<{ id: string; created_at: Date; summary: string | null; strengths: string | null; improvements: string | null; next_topics: string | null; readiness: string | null; instructor: I18nText | null; service: I18nText }[]>`
      select f.id, f.created_at, f.summary, f.strengths, f.improvements, f.next_topics, f.readiness, i.display_name as instructor, s.name as service
      from lesson_feedback f join bookings b on b.id = f.booking_id join services s on s.id = b.service_id left join instructors i on i.id = f.instructor_id
      where f.student_id = ${studentId} and f.visible_to_student order by f.created_at desc limit 30
    `,
    sql<{ id: string; created_at: Date; outcome: string; minor_count: number; major_count: number; critical_count: number; comment: string | null; recommended_lessons: number; recommended_topics: string | null; mistakes: { name: I18nText; severity: string; count: number; note: string | null }[] }[]>`
      select r.id, r.created_at, r.outcome, r.minor_count, r.major_count, r.critical_count, r.comment, r.recommended_lessons, r.recommended_topics,
        coalesce((select json_agg(json_build_object('name', c.name, 'severity', c.severity, 'count', m.count, 'note', m.note) order by c.sort_order)
          from mock_exam_mistakes m join mock_exam_criteria c on c.key = m.criterion_key where m.result_id = r.id), '[]') as mistakes
      from mock_exam_results r where r.student_id = ${studentId} order by r.created_at desc
    `,
  ]);
  return { skills, readiness: latest[0] ?? null, feedback, mock };
}

export async function studentPayments(studentId: string) {
  return sql<{ id: string; reference: string; purpose: string; method: string; status: string; amount_tetri: number; refunded_tetri: number; paid_at: Date | null; created_at: Date; is_test: boolean; booking_ref: string | null }[]>`
    select p.id, p.reference, p.purpose, p.method, p.status, p.amount_tetri, p.refunded_tetri, p.paid_at, p.created_at, p.is_test, b.reference as booking_ref
    from payments p left join bookings b on b.id = p.booking_id where p.student_id = ${studentId} and p.status in ('succeeded', 'pending')
    order by p.created_at desc
  `;
}
