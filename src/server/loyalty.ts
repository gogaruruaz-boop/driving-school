import 'server-only';
import { sql } from './db';
import { getSettingsUncached } from './settings';

/**
 * Runs after a lesson is marked completed:
 *  - awards loyalty points once per booking (unique index guarantees idempotency),
 *  - qualifies a pending referral on the referred student's first completed lesson.
 */
export async function onLessonCompleted(bookingId: string) {
  const settings = await getSettingsUncached();
  const rows = await sql<{ student_id: string | null }[]>`select student_id from bookings where id = ${bookingId} and status = 'completed'`;
  const studentId = rows[0]?.student_id;
  if (!studentId) return;

  if (settings.loyalty.enabled && settings.loyalty.pointsPerLesson > 0) {
    const inserted = await sql`
      insert into loyalty_transactions (student_id, points, kind, booking_id)
      values (${studentId}, ${settings.loyalty.pointsPerLesson}, 'earn_lesson', ${bookingId})
      on conflict do nothing returning id
    `;
    if (inserted.length) await sql`update students set loyalty_points = loyalty_points + ${settings.loyalty.pointsPerLesson} where id = ${studentId}`;
  }

  if (settings.referral.enabled) {
    await sql.begin(async (tx) => {
      const ref = await tx<{ id: string; referrer_student_id: string }[]>`
        select id, referrer_student_id from referrals where referred_student_id = ${studentId} and status = 'pending' for update
      `;
      if (!ref.length) return;
      const points = settings.referral.referrerPoints;
      await tx`
        update referrals set status = 'rewarded', qualifying_booking_id = ${bookingId}, referrer_points = ${points}, rewarded_at = now()
        where id = ${ref[0].id}
      `;
      if (points > 0) {
        await tx`insert into loyalty_transactions (student_id, points, kind, booking_id, note) values (${ref[0].referrer_student_id}, ${points}, 'earn_referral', ${bookingId}, 'referral')`;
        await tx`update students set loyalty_points = loyalty_points + ${points} where id = ${ref[0].referrer_student_id}`;
      }
    });
  }
}
