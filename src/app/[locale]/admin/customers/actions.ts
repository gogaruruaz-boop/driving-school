'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { anonymizeCustomer } from '@/server/crm';
import { DomainError } from '@/server/errors';
import { phoneSchema } from '@/lib/validation/booking';

const id = z.uuid();
const done = () => revalidatePath('/[locale]/admin/customers', 'layout');

export async function addCustomerNoteAction(studentId: string, body: string, visibility: 'staff' | 'instructors') {
  return runAction(async () => {
    const user = await requirePermission('customers.notes');
    await sql`insert into customer_notes (student_id, author_id, body, visibility) values (${id.parse(studentId)}, ${user.id}, ${z.string().trim().min(1).max(2000).parse(body)}, ${z.enum(['staff', 'instructors']).parse(visibility)})`;
    await audit(user, 'customer.note', 'student', studentId);
    done();
    return {};
  });
}

export async function deleteCustomerNoteAction(noteId: string) {
  return runAction(async () => {
    const user = await requirePermission('customers.notes');
    await sql`delete from customer_notes where id = ${id.parse(noteId)}`;
    await audit(user, 'customer.note.delete', 'customer_note', noteId);
    done();
    return {};
  });
}

export async function setCustomerTagsAction(studentId: string, tagIds: string[]) {
  return runAction(async () => {
    const user = await requirePermission('customers.manage');
    const list = z.array(id).max(20).parse(tagIds);
    await sql.begin(async (tx) => {
      await tx`delete from student_tags where student_id = ${id.parse(studentId)}`;
      for (const t of list) await tx`insert into student_tags (student_id, tag_id) values (${studentId}, ${t})`;
    });
    await audit(user, 'customer.tags', 'student', studentId, { after: list });
    done();
    return {};
  });
}

export async function updateCustomerAction(studentId: string, data: { fullName: string; phone: string; email: string; preferredTransmission: string; consentSms: boolean; consentEmail: boolean; consentMarketing: boolean }) {
  return runAction(async () => {
    const user = await requirePermission('customers.manage');
    const d = z.object({ fullName: z.string().trim().min(2).max(120), phone: phoneSchema, email: z.union([z.literal(''), z.email()]), preferredTransmission: z.enum(['', 'manual', 'automatic']), consentSms: z.boolean(), consentEmail: z.boolean(), consentMarketing: z.boolean() }).parse(data);
    try {
      await sql`
        update students set full_name = ${d.fullName}, phone = ${d.phone}, email = ${d.email || null}, preferred_transmission = ${d.preferredTransmission || null},
          consent_sms = ${d.consentSms}, consent_email = ${d.consentEmail}, consent_marketing = ${d.consentMarketing}
        where id = ${id.parse(studentId)} and anonymized_at is null
      `;
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw new DomainError('conflict');
      throw err;
    }
    await audit(user, 'customer.update', 'student', studentId, { after: { ...d, phone: '***' } });
    done();
    return {};
  });
}

/** Merges a duplicate record into this customer (bookings, payments and history move over). */
export async function mergeCustomerAction(targetId: string, duplicateId: string) {
  return runAction(async () => {
    const user = await requirePermission('customers.manage');
    const target = id.parse(targetId);
    const dup = id.parse(duplicateId);
    if (target === dup) throw new DomainError('validation');
    await sql.begin(async (tx) => {
      for (const table of ['bookings', 'payments', 'package_purchases', 'lesson_feedback', 'skill_assessments', 'mock_exam_results', 'notifications', 'waiting_list_entries', 'reviews', 'loyalty_transactions', 'customer_notes', 'promo_code_redemptions', 'booking_series']) {
        await tx`update ${tx(table)} set student_id = ${target} where student_id = ${dup}`;
      }
      await tx`update students t set loyalty_points = t.loyalty_points + d.loyalty_points, email = coalesce(t.email, d.email), profile_id = coalesce(t.profile_id, d.profile_id)
        from students d where t.id = ${target} and d.id = ${dup}`;
      await tx`update students set profile_id = null where id = ${dup}`;
      await tx`delete from student_tags where student_id = ${dup}`;
      await tx`delete from referrals where referred_student_id = ${dup} or referrer_student_id = ${dup}`;
      await tx`delete from favorites where student_id = ${dup}`;
      await tx`delete from students where id = ${dup}`;
    });
    await audit(user, 'customer.merge', 'student', target, { after: { merged: dup } });
    done();
    return {};
  });
}

export async function anonymizeCustomerAction(studentId: string) {
  return runAction(async () => {
    const user = await requirePermission('customers.delete');
    await anonymizeCustomer(id.parse(studentId));
    await audit(user, 'customer.anonymize', 'student', studentId);
    done();
    return {};
  });
}
