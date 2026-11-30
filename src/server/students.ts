import 'server-only';
import crypto from 'node:crypto';
import type { Queryable } from './db';
import type { Locale } from '@/lib/locales';

const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function randomCode(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

async function uniqueReferralCode(db: Queryable): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = randomCode(7);
    const rows = await db`select 1 from students where referral_code = ${code}`;
    if (!rows.length) return code;
  }
  throw new Error('Could not allocate a referral code');
}

export interface StudentContact {
  fullName: string;
  phone: string; // E.164
  email?: string | null;
  locale: Locale;
  profileId?: string | null;
  source?: string | null;
  utm?: Record<string, string> | null;
  createdBy?: string | null;
  consentMarketing?: boolean;
}

/**
 * Finds a student by linked profile or phone number, or creates one.
 * Existing records are never overwritten with guest-provided names (prevents tampering), and an
 * existing phone-number record is never linked to an account here: linking requires proof of
 * ownership (the booking's secure management link) — see linkStudentByManageToken().
 */
export async function findOrCreateStudent(db: Queryable, c: StudentContact): Promise<{ id: string; created: boolean }> {
  if (c.profileId) {
    const linked = await db<{ id: string }[]>`select id from students where profile_id = ${c.profileId} and anonymized_at is null`;
    if (linked.length) return { id: linked[0].id, created: false };
  }
  const byPhone = await db<{ id: string; profile_id: string | null; email: string | null }[]>`
    select id, profile_id, email from students where phone = ${c.phone} and anonymized_at is null
  `;
  if (byPhone.length) {
    const s = byPhone[0];
    await db`update students set email = coalesce(email, ${c.email ?? null}) where id = ${s.id}`;
    return { id: s.id, created: false };
  }
  const rows = await db<{ id: string }[]>`
    insert into students (full_name, phone, email, preferred_locale, profile_id, referral_code, source, utm, created_by, consent_marketing)
    values (${c.fullName.trim()}, ${c.phone}, ${c.email || null}, ${c.locale}, ${c.profileId ?? null},
      ${await uniqueReferralCode(db)}, ${c.source ?? null}, ${c.utm ? db.json(c.utm) : null}, ${c.createdBy ?? null}, ${c.consentMarketing ?? false})
    returning id
  `;
  return { id: rows[0].id, created: true };
}

/** Possible duplicate customer records: same e-mail, or same normalized name. */
export async function findDuplicateCandidates(db: Queryable, studentId: string) {
  return db<{ id: string; full_name: string; phone: string; email: string | null; reason: string }[]>`
    with me as (select * from students where id = ${studentId})
    select s.id, s.full_name, s.phone, s.email,
      case when s.email is not null and s.email = me.email then 'email' else 'name' end as reason
    from students s, me
    where s.id <> me.id and s.anonymized_at is null
      and ((s.email is not null and s.email = me.email)
        or regexp_replace(lower(s.full_name), '\\s+', ' ', 'g') = regexp_replace(lower(me.full_name), '\\s+', ' ', 'g'))
    limit 20
  `;
}

/** Links the student behind a booking-management token to an account (proof of ownership = the token). */
export async function linkStudentByManageToken(db: Queryable, manageTokenHash: string, profileId: string): Promise<string | null> {
  const rows = await db<{ student_id: string }[]>`
    select b.student_id from bookings b join students s on s.id = b.student_id
    where b.manage_token_hash = ${manageTokenHash} and s.profile_id is null and s.anonymized_at is null
    limit 1
  `;
  if (!rows.length) return null;
  const existing = await db`select 1 from students where profile_id = ${profileId}`;
  if (existing.length) return null;
  await db`update students set profile_id = ${profileId} where id = ${rows[0].student_id}`;
  return rows[0].student_id;
}
