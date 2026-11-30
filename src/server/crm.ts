import 'server-only';
import { sql } from './db';
import type { I18nText } from '@/lib/i18n-text';

export async function listCustomers(q: string | undefined, tag: string | undefined, limit: number, offset: number) {
  const term = q?.trim();
  const digits = term?.replace(/\D/g, '') ?? '';
  const where = sql`
    s.anonymized_at is null
    ${term ? sql`and (s.full_name ilike ${'%' + term + '%'} or s.email ilike ${'%' + term + '%'} ${digits.length >= 3 ? sql`or s.phone like ${'%' + digits + '%'}` : sql``})` : sql``}
    ${tag ? sql`and exists (select 1 from student_tags st where st.student_id = s.id and st.tag_id = ${tag})` : sql``}
  `;
  const [rows, total] = await Promise.all([
    sql<{ id: string; full_name: string; phone: string; email: string | null; created_at: Date; completed: number; upcoming: number; no_shows: number; last_lesson: Date | null; has_account: boolean; tags: { name: string; color: string }[] }[]>`
      select s.id, s.full_name, s.phone, s.email, s.created_at, (s.profile_id is not null) as has_account,
        (select count(*)::int from bookings b where b.student_id = s.id and b.status = 'completed') as completed,
        (select count(*)::int from bookings b where b.student_id = s.id and b.status in ('pending', 'confirmed') and b.starts_at > now()) as upcoming,
        (select count(*)::int from bookings b where b.student_id = s.id and b.status = 'no_show') as no_shows,
        (select max(b.starts_at) from bookings b where b.student_id = s.id and b.status = 'completed') as last_lesson,
        coalesce((select json_agg(json_build_object('name', t.name, 'color', t.color)) from student_tags st join customer_tags t on t.id = st.tag_id where st.student_id = s.id), '[]') as tags
      from students s where ${where} order by s.created_at desc limit ${limit} offset ${offset}
    `,
    sql<{ n: number }[]>`select count(*)::int as n from students s where ${where}`,
  ]);
  return { rows, total: total[0].n };
}

export async function customerProfile(id: string) {
  const s = await sql<{
    id: string;
    full_name: string;
    phone: string;
    email: string | null;
    preferred_locale: string;
    preferred_transmission: string | null;
    referral_code: string;
    referred_by: string | null;
    consent_sms: boolean;
    consent_email: boolean;
    consent_whatsapp: boolean;
    consent_telegram: boolean;
    consent_marketing: boolean;
    loyalty_points: number;
    source: string | null;
    utm: Record<string, string> | null;
    created_at: Date;
    anonymized_at: Date | null;
    profile_email: string | null;
  }[]>`
    select s.*, r.full_name as referred_by, p.email as profile_email from students s
    left join students r on r.id = s.referred_by_student_id left join profiles p on p.id = s.profile_id where s.id = ${id}
  `;
  if (!s.length) return null;
  const [stats, payments, packages, feedback, notes, tags, allTags, referrals, activity, mock] = await Promise.all([
    sql<{ completed: number; cancelled: number; late_cancelled: number; no_shows: number; upcoming: number; paid: number; outstanding: number }[]>`
      select
        count(*) filter (where status = 'completed')::int as completed,
        count(*) filter (where status = 'cancelled')::int as cancelled,
        count(*) filter (where status = 'cancelled' and late_cancellation)::int as late_cancelled,
        count(*) filter (where status = 'no_show')::int as no_shows,
        count(*) filter (where status in ('pending', 'confirmed') and starts_at > now())::int as upcoming,
        coalesce(sum(paid_tetri) filter (where status <> 'cancelled'), 0)::int as paid,
        coalesce(sum(total_tetri - paid_tetri) filter (where status in ('completed', 'no_show') and payment_status in ('unpaid', 'partially_paid')), 0)::int as outstanding
      from bookings where student_id = ${id}
    `,
    sql<{ id: string; reference: string; purpose: string; method: string; status: string; amount_tetri: number; refunded_tetri: number; paid_at: Date | null; is_test: boolean }[]>`
      select id, reference, purpose, method, status, amount_tetri, refunded_tetri, paid_at, is_test from payments where student_id = ${id} order by created_at desc limit 50
    `,
    sql<{ id: string; name: I18nText; lessons_total: number; lessons_used: number; status: string; expires_at: Date | null }[]>`
      select pp.id, lp.name, pp.lessons_total, pp.lessons_used, pp.status, pp.expires_at from package_purchases pp join lesson_packages lp on lp.id = pp.package_id
      where pp.student_id = ${id} order by pp.created_at desc
    `,
    sql<{ id: string; created_at: Date; summary: string | null; next_topics: string | null; readiness: string | null; instructor: I18nText | null; reference: string }[]>`
      select f.id, f.created_at, f.summary, f.next_topics, f.readiness, i.display_name as instructor, b.reference
      from lesson_feedback f left join instructors i on i.id = f.instructor_id join bookings b on b.id = f.booking_id
      where f.student_id = ${id} order by f.created_at desc limit 20
    `,
    sql<{ id: string; body: string; visibility: string; author: string | null; created_at: Date }[]>`
      select n.id, n.body, n.visibility, p.full_name as author, n.created_at from customer_notes n left join profiles p on p.id = n.author_id where n.student_id = ${id} order by n.created_at desc
    `,
    sql<{ id: string }[]>`select tag_id as id from student_tags where student_id = ${id}`,
    sql<{ id: string; name: string; color: string }[]>`select id, name, color from customer_tags order by name`,
    sql<{ full_name: string; status: string; created_at: Date }[]>`
      select s2.full_name, r.status, r.created_at from referrals r join students s2 on s2.id = r.referred_student_id where r.referrer_student_id = ${id}
    `,
    sql<{ type: string; reference: string; created_at: Date; actor_role: string | null }[]>`
      select e.type, b.reference, e.created_at, e.actor_role from booking_events e join bookings b on b.id = e.booking_id
      where b.student_id = ${id} order by e.created_at desc limit 30
    `,
    sql<{ id: string; outcome: string; created_at: Date; minor_count: number; major_count: number; critical_count: number }[]>`
      select id, outcome, created_at, minor_count, major_count, critical_count from mock_exam_results where student_id = ${id} order by created_at desc
    `,
  ]);
  return { student: s[0], stats: stats[0], payments, packages, feedback, notes, tags: tags.map((t) => t.id), allTags, referrals, activity, mock };
}

/** Full personal-data export for a customer (data portability). */
export async function exportCustomerData(id: string) {
  const [student, bookings, payments, feedback, skills, mock, notifications, reviews, loyalty, packages] = await Promise.all([
    sql`select id, full_name, phone, email, preferred_locale, preferred_transmission, referral_code, consent_sms, consent_email, consent_whatsapp, consent_telegram, consent_marketing, source, utm, created_at from students where id = ${id}`,
    sql`select reference, status, starts_at, ends_at, transmission, total_tetri, paid_tetri, payment_status, customer_notes, created_at from bookings where student_id = ${id} order by starts_at`,
    sql`select reference, purpose, method, status, amount_tetri, refunded_tetri, paid_at from payments where student_id = ${id}`,
    sql`select created_at, summary, strengths, improvements, next_topics, readiness from lesson_feedback where student_id = ${id} and visible_to_student`,
    sql`select skill_key, level, note, created_at from skill_assessments where student_id = ${id}`,
    sql`select outcome, minor_count, major_count, critical_count, comment, created_at from mock_exam_results where student_id = ${id}`,
    sql`select channel, template_key, status, created_at from notifications where student_id = ${id}`,
    sql`select rating_instructor, rating_cleanliness, rating_overall, comment, status, created_at from reviews where student_id = ${id}`,
    sql`select points, kind, created_at from loyalty_transactions where student_id = ${id}`,
    sql`select lessons_total, lessons_used, status, purchased_at, expires_at from package_purchases where student_id = ${id}`,
  ]);
  return { exportedAt: new Date().toISOString(), student: student[0], bookings, payments, feedback, skills, mockExams: mock, notifications, reviews, loyalty, packages };
}

/**
 * Deletion workflow: personal data is anonymized while financial and booking records needed for
 * accounting remain (without identifying data). The linked login account is deactivated.
 */
export async function anonymizeCustomer(id: string) {
  await sql.begin(async (tx) => {
    const s = await tx<{ profile_id: string | null }[]>`select profile_id from students where id = ${id} for update`;
    if (!s.length) return;
    await tx`
      update students set full_name = 'Deleted customer', phone = ${'deleted-' + id.slice(0, 8)}, email = null, telegram_chat_id = null, utm = null,
        consent_sms = false, consent_email = false, consent_whatsapp = false, consent_telegram = false, consent_marketing = false,
        anonymized_at = now(), profile_id = null
      where id = ${id}
    `;
    await tx`update bookings set customer_notes = null where student_id = ${id}`;
    await tx`delete from customer_notes where student_id = ${id}`;
    await tx`delete from notifications where student_id = ${id}`;
    await tx`update reviews set display_name = '—', comment = null where student_id = ${id}`;
    await tx`update waiting_list_entries set status = 'cancelled' where student_id = ${id} and status in ('active', 'offered')`;
    if (s[0].profile_id) {
      await tx`update profiles set is_active = false, full_name = '', phone = null, email = null where id = ${s[0].profile_id}`;
      await tx`delete from sessions where profile_id = ${s[0].profile_id}`;
    }
    await tx`update data_requests set status = 'completed', completed_at = now() where student_id = ${id} and kind = 'deletion' and status = 'requested'`;
  });
}
