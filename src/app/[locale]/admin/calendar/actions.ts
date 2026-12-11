'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { flagBookingsForException } from '@/server/booking/lifecycle';
import { randomToken, sha256 } from '@/server/auth/crypto';
import { env } from '@/server/env';
import { localToUtc } from '@/lib/time';

const exceptionSchema = z.object({
  resourceType: z.enum(['business', 'vehicle', 'instructor', 'location']),
  resourceId: z.uuid().nullable().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  kind: z.enum(['holiday', 'maintenance', 'unavailable', 'sick_leave', 'vacation', 'other']),
  reason: z.string().max(300).optional(),
});

/** Blocks time for a resource (maintenance, holiday, leave…). Affected bookings are flagged, never changed. */
export async function createExceptionAction(raw: z.input<typeof exceptionSchema>) {
  return runAction(async () => {
    const user = await requirePermission('calendar.manage');
    const d = exceptionSchema.parse(raw);
    if (d.resourceType !== 'business' && !d.resourceId) throw new z.ZodError([{ code: 'custom', path: ['resourceId'], message: 'required', input: null }]);
    const start = new Date(localToUtc(d.startDate, d.startTime));
    const end = new Date(localToUtc(d.endDate, d.endTime));
    if (end <= start) throw new z.ZodError([{ code: 'custom', path: ['endTime'], message: 'invalid', input: d.endTime }]);
    const rows = await sql<{ id: string }[]>`
      insert into availability_exceptions (resource_type, resource_id, starts_at, ends_at, kind, status, reason, created_by, reviewed_by, reviewed_at)
      values (${d.resourceType}, ${d.resourceType === 'business' ? null : d.resourceId!}, ${start}, ${end}, ${d.kind}, 'approved', ${d.reason || null}, ${user.id}, ${user.id}, now())
      returning id
    `;
    const affected = await flagBookingsForException(rows[0].id);
    await audit(user, 'exception.create', 'availability_exception', rows[0].id, { after: d });
    revalidatePath('/[locale]/admin', 'layout');
    return { id: rows[0].id, affected };
  });
}

export async function deleteExceptionAction(id: string) {
  return runAction(async () => {
    const user = await requirePermission('calendar.manage');
    const rows = await sql<{ resource_type: string; starts_at: Date; ends_at: Date }[]>`delete from availability_exceptions where id = ${z.uuid().parse(id)} returning resource_type, starts_at, ends_at`;
    await audit(user, 'exception.delete', 'availability_exception', id, { before: rows[0] });
    if (rows[0]) {
      // Freed capacity may match waiting customers.
      const { processWaitlistForSlot } = await import('@/server/waitlist/service');
      const services = await sql<{ id: string }[]>`select id from services where is_active limit 1`;
      if (services[0]) await processWaitlistForSlot(services[0].id, rows[0].starts_at, rows[0].ends_at).catch(() => {});
    }
    revalidatePath('/[locale]/admin', 'layout');
    return {};
  });
}

export async function reviewExceptionAction(id: string, decision: 'approved' | 'rejected') {
  return runAction(async () => {
    const user = await requirePermission('calendar.manage');
    await sql`update availability_exceptions set status = ${z.enum(['approved', 'rejected']).parse(decision)}, reviewed_by = ${user.id}, reviewed_at = now() where id = ${z.uuid().parse(id)}`;
    if (decision === 'approved') await flagBookingsForException(id);
    await audit(user, `exception.${decision}`, 'availability_exception', id);
    revalidatePath('/[locale]/admin', 'layout');
    return {};
  });
}

export async function createCalendarFeedAction(raw: { scope: 'all' | 'vehicle' | 'instructor' | 'location'; resourceId?: string | null; label?: string }) {
  return runAction(async () => {
    const user = await requirePermission('calendar.manage');
    const d = z.object({ scope: z.enum(['all', 'vehicle', 'instructor', 'location']), resourceId: z.uuid().nullable().optional(), label: z.string().max(80).optional() }).parse(raw);
    const token = randomToken(24);
    await sql`insert into calendar_feeds (token_hash, scope, resource_id, label, created_by) values (${sha256(token)}, ${d.scope}, ${d.resourceId ?? null}, ${d.label ?? null}, ${user.id})`;
    await audit(user, 'calendar_feed.create', 'calendar_feed', null, { after: { scope: d.scope } });
    revalidatePath('/[locale]/admin/calendar', 'page');
    return { url: `${env.siteUrl}/api/calendar/${token}` };
  });
}

export async function revokeCalendarFeedAction(id: string) {
  return runAction(async () => {
    const user = await requirePermission('calendar.manage');
    await sql`update calendar_feeds set revoked_at = now() where id = ${z.uuid().parse(id)}`;
    await audit(user, 'calendar_feed.revoke', 'calendar_feed', id);
    revalidatePath('/[locale]/admin/calendar', 'page');
    return {};
  });
}
