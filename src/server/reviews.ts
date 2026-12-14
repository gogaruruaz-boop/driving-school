import 'server-only';
import { sql } from './db';
import { DomainError } from './errors';
import { sha256 } from './auth/crypto';
import { groupIdFromManageToken } from './booking/tokens';

export async function eligibleBookingForReview(token: string, bookingId: string) {
  const groupId = groupIdFromManageToken(token);
  if (!groupId) return null;
  const rows = await sql<{ id: string; student_id: string; instructor_id: string; vehicle_id: string; status: string; has_review: boolean; student_name: string; locale: string }[]>`
    select b.id, b.student_id, b.instructor_id, b.vehicle_id, b.status, exists(select 1 from reviews r where r.booking_id = b.id) as has_review,
      s.full_name as student_name, b.locale
    from bookings b join students s on s.id = b.student_id
    where b.id = ${bookingId} and b.group_id = ${groupId} and b.manage_token_hash = ${sha256(token)}
  `;
  return rows[0] ?? null;
}

/** Only students with a completed lesson (proven by the booking's secure link or their account) can review. */
export async function submitReview(input: { bookingId: string; token?: string; studentId?: string; instructor: number; cleanliness: number; overall: number; comment: string | null; displayName: string }) {
  let b: { id: string; student_id: string; instructor_id: string; vehicle_id: string; status: string; has_review: boolean; locale: string } | null = null;
  if (input.token) b = await eligibleBookingForReview(input.token, input.bookingId);
  else if (input.studentId) {
    const rows = await sql<{ id: string; student_id: string; instructor_id: string; vehicle_id: string; status: string; has_review: boolean; locale: string }[]>`
      select b.id, b.student_id, b.instructor_id, b.vehicle_id, b.status, exists(select 1 from reviews r where r.booking_id = b.id) as has_review, b.locale
      from bookings b where b.id = ${input.bookingId} and b.student_id = ${input.studentId}
    `;
    b = rows[0] ?? null;
  }
  if (!b || b.status !== 'completed') throw new DomainError('review_not_eligible');
  if (b.has_review) throw new DomainError('review_exists');
  await sql`
    insert into reviews (booking_id, student_id, instructor_id, vehicle_id, rating_instructor, rating_cleanliness, rating_overall, comment, display_name, locale)
    values (${b.id}, ${b.student_id}, ${b.instructor_id}, ${b.vehicle_id}, ${input.instructor}, ${input.cleanliness}, ${input.overall}, ${input.comment}, ${input.displayName}, ${b.locale})
  `;
}

export async function moderateReview(reviewId: string, status: 'published' | 'rejected' | 'hidden', note: string | null, userId: string) {
  await sql`
    update reviews set status = ${status}, moderated_by = ${userId}, moderated_at = now(), moderation_note = ${note},
      published_at = case when ${status} = 'published' then coalesce(published_at, now()) else published_at end
    where id = ${reviewId}
  `;
  if (status !== 'published') await sql`update review_reports set resolved_at = now(), resolved_by = ${userId} where review_id = ${reviewId} and resolved_at is null`;
}

export async function reportReview(reviewId: string, reason: string, reporterHash: string) {
  const r = await sql`select 1 from reviews where id = ${reviewId} and status = 'published'`;
  if (!r.length) throw new DomainError('not_found');
  await sql`insert into review_reports (review_id, reason, reporter_hash) values (${reviewId}, ${reason}, ${reporterHash})`;
}
