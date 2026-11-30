'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { authProvider } from '@/server/auth/session';
import { isStrongPassword } from '@/server/auth/password';
import { storeImage, deleteMedia } from '@/server/media';
import { DomainError } from '@/server/errors';
import { timeToMinutes } from '@/lib/time';

const windowSchema = z.object({ weekday: z.number().int().min(1).max(7), start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/) });

/** Replaces the weekly schedule of a resource. Existing bookings are never changed. */
export async function saveScheduleAction(resourceType: 'business' | 'location' | 'instructor' | 'vehicle', resourceId: string | null, windows: z.input<typeof windowSchema>[]) {
  return runAction(async () => {
    const type = z.enum(['business', 'location', 'instructor', 'vehicle']).parse(resourceType);
    const rid = type === 'business' ? null : z.uuid().parse(resourceId);
    const user = await requirePermission(type === 'instructor' ? ['calendar.manage', 'instructors.manage', 'instructor.availability'] : ['calendar.manage']);
    if (!user.permissions.has('calendar.manage') && !user.permissions.has('instructors.manage')) {
      // Instructors may edit only their own weekly schedule, and only when the owner allowed it.
      const own = await sql`select 1 from instructors where id = ${rid} and profile_id = ${user.id} and can_manage_availability`;
      if (!own.length) throw new DomainError('forbidden');
    }
    const list = z.array(windowSchema).max(50).parse(windows);
    for (const w of list) if (timeToMinutes(w.end) <= timeToMinutes(w.start)) throw new DomainError('validation');
    await sql.begin(async (tx) => {
      await tx`delete from availability_schedules where resource_type = ${type} and resource_id is not distinct from ${rid}`;
      for (const w of list) {
        await tx`insert into availability_schedules (resource_type, resource_id, weekday, start_time, end_time) values (${type}, ${rid}, ${w.weekday}, ${w.start}, ${w.end})`;
      }
    });
    await audit(user, 'schedule.save', type, rid, { after: list });
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}

export async function saveInstructorRelationsAction(instructorId: string, data: { serviceIds: string[]; vehicles: { id: string; primary: boolean }[] }) {
  return runAction(async () => {
    const user = await requirePermission('instructors.manage');
    const id = z.uuid().parse(instructorId);
    const d = z.object({ serviceIds: z.array(z.uuid()).max(20), vehicles: z.array(z.object({ id: z.uuid(), primary: z.boolean() })).max(20) }).parse(data);
    await sql.begin(async (tx) => {
      await tx`delete from instructor_services where instructor_id = ${id}`;
      for (const s of d.serviceIds) await tx`insert into instructor_services (instructor_id, service_id) values (${id}, ${s})`;
      await tx`delete from instructor_vehicles where instructor_id = ${id}`;
      for (const v of d.vehicles) await tx`insert into instructor_vehicles (instructor_id, vehicle_id, is_primary) values (${id}, ${v.id}, ${v.primary})`;
    });
    await audit(user, 'instructor.relations', 'instructor', id, { after: d });
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}

export async function uploadInstructorPhotoAction(instructorId: string, form: FormData) {
  return runAction(async () => {
    const user = await requirePermission('instructors.manage');
    const id = z.uuid().parse(instructorId);
    const file = form.get('file');
    if (!(file instanceof File)) throw new DomainError('validation');
    const media = await storeImage(file, user.id, { maxWidth: 1200 });
    const old = await sql<{ photo_media_id: string | null }[]>`select photo_media_id from instructors where id = ${id}`;
    await sql`update instructors set photo_media_id = ${media.id} where id = ${id}`;
    if (old[0]?.photo_media_id) await deleteMedia(old[0].photo_media_id);
    await audit(user, 'instructor.photo', 'instructor', id);
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}

/** Creates (or links) a portal account with the instructor role for an instructor profile. */
export async function createInstructorAccountAction(instructorId: string, email: string, password: string) {
  return runAction(async () => {
    const user = await requirePermission(['users.manage', 'instructors.manage']);
    const id = z.uuid().parse(instructorId);
    const mail = z.email().parse(email).toLowerCase();
    if (!isStrongPassword(password)) throw new DomainError('weak_password');
    const ins = await sql<{ profile_id: string | null; display_name: { ka?: string } }[]>`select profile_id, display_name from instructors where id = ${id}`;
    if (!ins.length) throw new DomainError('not_found');
    if (ins[0].profile_id) throw new DomainError('conflict');
    const exists = await sql`select 1 from profiles where email = ${mail}`;
    if (exists.length) throw new DomainError('email_taken');
    const profileId = await authProvider().adminCreateUser(mail, password, crypto.randomUUID());
    await sql`
      insert into profiles (id, email, full_name, role_key) values (${profileId}, ${mail}, ${ins[0].display_name.ka ?? ''}, 'instructor')
      on conflict (id) do update set role_key = 'instructor', email = excluded.email
    `;
    await sql`update instructors set profile_id = ${profileId} where id = ${id}`;
    await audit(user, 'instructor.account', 'instructor', id, { after: { email: mail } });
    revalidatePath('/[locale]/admin', 'layout');
    return {};
  });
}
