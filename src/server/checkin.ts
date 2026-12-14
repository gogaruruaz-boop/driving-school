import 'server-only';
import { sql } from './db';
import { verifyCheckinToken } from './booking/tokens';
import type { CurrentUser } from './auth/session';
import type { I18nText } from '@/lib/i18n-text';

export interface CheckinBooking {
  id: string;
  reference: string;
  status: string;
  starts_at: Date;
  ends_at: Date;
  checked_in_at: Date | null;
  instructor_id: string;
  service: I18nText;
  location: I18nText;
  instructor: I18nText;
  vehicle: string;
  student_name: string | null;
}

/**
 * Resolves a scanned QR token (or a typed booking reference) for a signed-in staff member.
 * Staff without booking management (instructors) only resolve their own lessons; anything else returns null.
 */
export async function resolveCheckin(token: string, user: Pick<CurrentUser, 'permissions' | 'instructorId'>): Promise<CheckinBooking | null> {
  const decoded = decodeURIComponent(token).trim();
  const reference = verifyCheckinToken(decoded) ?? (/^DS-[A-Z0-9]{6}$/i.test(decoded) ? decoded.toUpperCase() : null);
  if (!reference) return null;
  const rows = await sql<CheckinBooking[]>`
    select b.id, b.reference, b.status, b.starts_at, b.ends_at, b.checked_in_at, b.instructor_id,
      s.name as service, l.name as location, i.display_name as instructor, v.code || ' · ' || v.brand || ' ' || v.model as vehicle,
      st.full_name as student_name
    from bookings b join services s on s.id = b.service_id join training_locations l on l.id = b.location_id
      join instructors i on i.id = b.instructor_id join vehicles v on v.id = b.vehicle_id left join students st on st.id = b.student_id
    where b.reference = ${reference} and b.status not in ('hold', 'expired')
  `;
  const b = rows[0];
  if (!b) return null;
  if (!user.permissions.has('bookings.manage') && b.instructor_id !== user.instructorId) return null;
  return b;
}
