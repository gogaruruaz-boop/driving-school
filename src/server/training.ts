import 'server-only';
import { sql } from './db';
import { DomainError } from './errors';
import type { I18nText } from '@/lib/i18n-text';

export type Readiness = 'not_ready' | 'developing' | 'nearly_ready' | 'ready';

export interface FeedbackInput {
  bookingId: string;
  summary: string | null;
  strengths: string | null;
  improvements: string | null;
  nextTopics: string | null;
  readiness: Readiness | null;
  visibleToStudent: boolean;
  skills: { key: string; level: number; note: string | null }[];
}

export interface MockExamInput {
  bookingId: string;
  durationMinutes: number | null;
  outcome: 'ready' | 'needs_practice' | 'not_ready';
  comment: string | null;
  recommendedLessons: number;
  recommendedTopics: string | null;
  mistakes: { key: string; count: number; note: string | null }[];
}

/** `instructorId` restricts the write to lessons assigned to that instructor (instructor portal). */
interface Scope {
  instructorId: string | null;
}

async function loadLesson(bookingId: string, scope: Scope) {
  const rows = await sql<{ id: string; student_id: string | null; instructor_id: string; status: string; starts_at: Date; is_mock_exam: boolean }[]>`
    select b.id, b.student_id, b.instructor_id, b.status, b.starts_at, s.is_mock_exam
    from bookings b join services s on s.id = b.service_id where b.id = ${bookingId}
  `;
  const b = rows[0];
  if (!b || (scope.instructorId && b.instructor_id !== scope.instructorId)) throw new DomainError('booking_not_found');
  if (!b.student_id) throw new DomainError('booking_not_found');
  // Feedback is only meaningful for lessons that took place (or are taking place).
  if (!['in_progress', 'completed'].includes(b.status)) throw new DomainError('feedback_not_available');
  return b as typeof b & { student_id: string };
}

export async function saveLessonFeedback(input: FeedbackInput, scope: Scope) {
  const b = await loadLesson(input.bookingId, scope);
  const validSkills = new Set((await sql<{ key: string }[]>`select key from skills where is_active`).map((r) => r.key));
  for (const s of input.skills) if (!validSkills.has(s.key) || s.level < 1 || s.level > 5) throw new DomainError('validation');
  return sql.begin(async (tx) => {
    const f = await tx<{ id: string }[]>`
      insert into lesson_feedback (booking_id, student_id, instructor_id, summary, strengths, improvements, next_topics, readiness, visible_to_student)
      values (${b.id}, ${b.student_id}, ${b.instructor_id}, ${input.summary}, ${input.strengths}, ${input.improvements}, ${input.nextTopics}, ${input.readiness}, ${input.visibleToStudent})
      on conflict (booking_id) do update set summary = excluded.summary, strengths = excluded.strengths, improvements = excluded.improvements,
        next_topics = excluded.next_topics, readiness = excluded.readiness, visible_to_student = excluded.visible_to_student
      returning id
    `;
    await tx`delete from skill_assessments where feedback_id = ${f[0].id}`;
    for (const s of input.skills) {
      await tx`insert into skill_assessments (feedback_id, student_id, skill_key, level, note) values (${f[0].id}, ${b.student_id}, ${s.key}, ${s.level}, ${s.note})`;
    }
    return { id: f[0].id };
  });
}

export async function saveMockExamResult(input: MockExamInput, scope: Scope) {
  const b = await loadLesson(input.bookingId, scope);
  if (!b.is_mock_exam) throw new DomainError('not_mock_exam');
  const criteria = new Map((await sql<{ key: string; severity: 'minor' | 'major' | 'critical' }[]>`select key, severity from mock_exam_criteria where is_active`).map((c) => [c.key, c.severity]));
  const counts = { minor: 0, major: 0, critical: 0 };
  for (const m of input.mistakes) {
    const sev = criteria.get(m.key);
    if (!sev || m.count < 1 || m.count > 50) throw new DomainError('validation');
    counts[sev] += m.count;
  }
  return sql.begin(async (tx) => {
    const r = await tx<{ id: string }[]>`
      insert into mock_exam_results (booking_id, student_id, instructor_id, duration_minutes, outcome, minor_count, major_count, critical_count, comment, recommended_lessons, recommended_topics)
      values (${b.id}, ${b.student_id}, ${b.instructor_id}, ${input.durationMinutes}, ${input.outcome}, ${counts.minor}, ${counts.major}, ${counts.critical}, ${input.comment}, ${input.recommendedLessons}, ${input.recommendedTopics})
      on conflict (booking_id) do update set duration_minutes = excluded.duration_minutes, outcome = excluded.outcome, minor_count = excluded.minor_count,
        major_count = excluded.major_count, critical_count = excluded.critical_count, comment = excluded.comment,
        recommended_lessons = excluded.recommended_lessons, recommended_topics = excluded.recommended_topics
      returning id
    `;
    await tx`delete from mock_exam_mistakes where result_id = ${r[0].id}`;
    for (const m of input.mistakes) {
      await tx`insert into mock_exam_mistakes (result_id, criterion_key, count, note) values (${r[0].id}, ${m.key}, ${m.count}, ${m.note})`;
    }
    return { id: r[0].id, ...counts };
  });
}

/** Existing feedback / exam result for a lesson, used to prefill the forms. */
export async function lessonEvaluation(bookingId: string) {
  const [feedback, skills, exam, mistakes] = await Promise.all([
    sql<{ summary: string | null; strengths: string | null; improvements: string | null; next_topics: string | null; readiness: Readiness | null; visible_to_student: boolean }[]>`
      select summary, strengths, improvements, next_topics, readiness, visible_to_student from lesson_feedback where booking_id = ${bookingId}
    `,
    sql<{ skill_key: string; level: number; note: string | null }[]>`
      select sa.skill_key, sa.level, sa.note from skill_assessments sa join lesson_feedback f on f.id = sa.feedback_id where f.booking_id = ${bookingId}
    `,
    sql<{ duration_minutes: number | null; outcome: MockExamInput['outcome']; comment: string | null; recommended_lessons: number; recommended_topics: string | null }[]>`
      select duration_minutes, outcome, comment, recommended_lessons, recommended_topics from mock_exam_results where booking_id = ${bookingId}
    `,
    sql<{ criterion_key: string; count: number; note: string | null }[]>`
      select m.criterion_key, m.count, m.note from mock_exam_mistakes m join mock_exam_results r on r.id = m.result_id where r.booking_id = ${bookingId}
    `,
  ]);
  return { feedback: feedback[0] ?? null, skills, exam: exam[0] ?? null, mistakes };
}

export async function evaluationCatalog() {
  const [skills, criteria] = await Promise.all([
    sql<{ key: string; name: I18nText }[]>`select key, name from skills where is_active order by sort_order`,
    sql<{ key: string; name: I18nText; category: string; severity: 'minor' | 'major' | 'critical' }[]>`
      select key, name, category, severity from mock_exam_criteria where is_active order by sort_order
    `,
  ]);
  return { skills, criteria };
}
