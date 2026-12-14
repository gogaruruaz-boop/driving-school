import 'server-only';
import QRCode from 'qrcode';
import { sql } from '../db';
import { env } from '../env';
import { getSettings } from '../settings';
import { sha256 } from '../auth/crypto';
import { notifyStudent } from '../notifications/service';
import { checkinToken, groupIdFromManageToken, manageTokenFor } from './tokens';
import { normalizePhone } from '@/lib/phone';
import type { I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export interface ManagedBooking {
  id: string;
  reference: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  startsAt: Date;
  endsAt: Date;
  durationMinutes: number;
  transmission: 'manual' | 'automatic';
  totalTetri: number;
  paidTetri: number;
  serviceId: string;
  serviceName: I18nText;
  isMockExam: boolean;
  vehicleId: string;
  vehicleLabel: string;
  vehicleCode: string;
  vehiclePreference: 'any' | 'specific';
  instructorId: string;
  instructorPreference: 'any' | 'specific';
  instructorName: I18nText;
  locationName: I18nText;
  locationAddress: I18nText;
  locationMapUrl: string | null;
  rescheduleCount: number;
  studentId: string | null;
  studentName: string | null;
  studentHasAccount: boolean;
  canCancel: boolean;
  lateCancel: boolean;
  canReschedule: boolean;
  hasReview: boolean;
}

export async function bookingsForManageToken(token: string): Promise<ManagedBooking[]> {
  const groupId = groupIdFromManageToken(token);
  if (!groupId) return [];
  const settings = await getSettings();
  const rows = await sql<{
    id: string;
    reference: string;
    status: string;
    payment_status: string;
    payment_method: string | null;
    starts_at: Date;
    ends_at: Date;
    duration_minutes: number;
    transmission: 'manual' | 'automatic';
    total_tetri: number;
    paid_tetri: number;
    service_id: string;
    service_name: I18nText;
    is_mock_exam: boolean;
    vehicle_id: string;
    brand: string;
    model: string;
    year: number | null;
    code: string;
    vehicle_preference: 'any' | 'specific';
    instructor_id: string;
    instructor_preference: 'any' | 'specific';
    instructor_name: I18nText;
    location_name: I18nText;
    location_address: I18nText;
    map_url: string | null;
    reschedule_count: number;
    student_id: string | null;
    student_name: string | null;
    has_account: boolean;
    has_review: boolean;
  }[]>`
    select b.id, b.reference, b.status, b.payment_status, b.payment_method, b.starts_at, b.ends_at, b.duration_minutes, b.transmission,
      b.total_tetri, b.paid_tetri, b.service_id, s.name as service_name, s.is_mock_exam, b.vehicle_id, v.brand, v.model, v.year, v.code, b.vehicle_preference,
      b.instructor_id, b.instructor_preference, i.display_name as instructor_name, l.name as location_name, l.address as location_address, l.map_url,
      b.reschedule_count, b.student_id, st.full_name as student_name, (st.profile_id is not null) as has_account,
      exists(select 1 from reviews r where r.booking_id = b.id) as has_review
    from bookings b
    join services s on s.id = b.service_id
    join vehicles v on v.id = b.vehicle_id
    join instructors i on i.id = b.instructor_id
    join training_locations l on l.id = b.location_id
    left join students st on st.id = b.student_id
    where b.group_id = ${groupId} and b.manage_token_hash = ${sha256(token)}
    order by b.starts_at
  `;
  const now = Date.now();
  const r = settings.booking;
  return rows.map((b) => {
    const hoursBefore = (b.starts_at.getTime() - now) / 3_600_000;
    const active = ['pending', 'confirmed'].includes(b.status);
    const late = hoursBefore < r.cancellationNoticeHours;
    return {
      id: b.id,
      reference: b.reference,
      status: b.status,
      paymentStatus: b.payment_status,
      paymentMethod: b.payment_method,
      startsAt: b.starts_at,
      endsAt: b.ends_at,
      durationMinutes: b.duration_minutes,
      transmission: b.transmission,
      totalTetri: b.total_tetri,
      paidTetri: b.paid_tetri,
      serviceId: b.service_id,
      serviceName: b.service_name,
      isMockExam: b.is_mock_exam,
      vehicleId: b.vehicle_id,
      vehicleLabel: `${b.brand} ${b.model}${b.year ? ` ${b.year}` : ''}`,
      vehicleCode: b.code,
      vehiclePreference: b.vehicle_preference,
      instructorId: b.instructor_id,
      instructorPreference: b.instructor_preference,
      instructorName: b.instructor_name,
      locationName: b.location_name,
      locationAddress: b.location_address,
      locationMapUrl: b.map_url,
      rescheduleCount: b.reschedule_count,
      studentId: b.student_id,
      studentName: b.student_name,
      studentHasAccount: b.has_account,
      canCancel: active && r.allowStudentCancel && hoursBefore > 0 && (!late || r.allowLateCancellation),
      lateCancel: active && late,
      canReschedule: active && r.allowStudentReschedule && hoursBefore >= r.rescheduleNoticeHours && b.reschedule_count < r.maxReschedules,
      hasReview: b.has_review,
    };
  });
}

export async function checkinQrSvg(reference: string, locale: Locale): Promise<string> {
  const url = `${env.siteUrl}/${locale}/checkin/${encodeURIComponent(checkinToken(reference))}`;
  return QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#17181a', light: '#ffffff' } });
}

/**
 * "Find my booking": sends the management link by SMS (and e-mail) to the phone on file.
 * Always returns without revealing whether a booking exists.
 */
export async function resendManageLink(reference: string, phoneRaw: string) {
  const phone = normalizePhone(phoneRaw);
  if (!phone) return;
  const rows = await sql<{ group_id: string; manage_token_version: number; student_id: string; locale: Locale; manage_token_hash: string | null }[]>`
    select b.group_id, b.manage_token_version, b.student_id, b.locale, b.manage_token_hash
    from bookings b join students s on s.id = b.student_id
    where upper(b.reference) = ${reference.trim().toUpperCase()} and s.phone = ${phone} and b.group_id is not null
      and b.status not in ('hold', 'expired')
  `;
  const b = rows[0];
  if (!b) return;
  const token = manageTokenFor(b.group_id, b.manage_token_version);
  if (b.manage_token_hash !== sha256(token)) {
    await sql`update bookings set manage_token_hash = ${sha256(token)} where group_id = ${b.group_id} and status not in ('hold', 'expired')`;
  }
  await notifyStudent(b.student_id, 'booking_link', { manage_url: `${env.siteUrl}/${b.locale}/manage/${token}` }, { dedupe: `booking_link:${b.group_id}:${Math.floor(Date.now() / 600_000)}`, locale: b.locale });
}

function icsDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function icsEscape(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function buildIcs(events: { uid: string; start: Date; end: Date; title: string; description: string; location: string }[], calName: string) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Driving School//Booking//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(calName)}`];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(e.start)}`,
      `DTEND:${icsDate(e.end)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      `DESCRIPTION:${icsEscape(e.description)}`,
      `LOCATION:${icsEscape(e.location)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsEscape(e.title)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map((l) => (l.length > 74 ? l.match(/.{1,74}/g)!.join('\r\n ') : l)).join('\r\n');
}

export function googleCalendarUrl(e: { start: Date; end: Date; title: string; description: string; location: string }) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${icsDate(e.start)}/${icsDate(e.end)}`, details: e.description, location: e.location, ctz: 'Asia/Tbilisi' });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
