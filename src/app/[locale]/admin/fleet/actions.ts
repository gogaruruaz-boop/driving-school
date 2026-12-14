'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { deleteMedia, storeImage } from '@/server/media';

const id = z.uuid();
const done = () => revalidatePath('/[locale]', 'layout');

export async function uploadVehiclePhotosAction(vehicleId: string, form: FormData) {
  return runAction(async () => {
    const user = await requirePermission('fleet.manage');
    id.parse(vehicleId);
    const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0).slice(0, 10);
    for (const f of files) {
      const media = await storeImage(f, user.id);
      const existing = await sql<{ n: number }[]>`select count(*)::int as n from vehicle_photos where vehicle_id = ${vehicleId}`;
      await sql`insert into vehicle_photos (vehicle_id, media_id, is_primary, sort_order) values (${vehicleId}, ${media.id}, ${existing[0].n === 0}, ${existing[0].n})`;
    }
    await audit(user, 'vehicle.photos.upload', 'vehicle', vehicleId, { after: { count: files.length } });
    done();
    return { count: files.length };
  });
}

export async function vehiclePhotoAction(photoId: string, op: 'primary' | 'delete' | 'up' | 'down', alt?: { ka: string; en: string; ru: string }) {
  return runAction(async () => {
    const user = await requirePermission('fleet.manage');
    const rows = await sql<{ vehicle_id: string; media_id: string; sort_order: number }[]>`select vehicle_id, media_id, sort_order from vehicle_photos where id = ${id.parse(photoId)}`;
    const p = rows[0];
    if (!p) return {};
    if (op === 'primary') {
      await sql`update vehicle_photos set is_primary = (id = ${photoId}) where vehicle_id = ${p.vehicle_id}`;
    } else if (op === 'delete') {
      await sql`delete from vehicle_photos where id = ${photoId}`;
      await deleteMedia(p.media_id);
    } else {
      // Swap with the neighbouring photo.
      const list = await sql<{ id: string; sort_order: number }[]>`select id, sort_order from vehicle_photos where vehicle_id = ${p.vehicle_id} order by sort_order, created_at`;
      const idx = list.findIndex((x) => x.id === photoId);
      const other = list[op === 'up' ? idx - 1 : idx + 1];
      if (other) {
        await sql.begin(async (tx) => {
          for (const [i, row] of list.entries()) await tx`update vehicle_photos set sort_order = ${i} where id = ${row.id}`;
          await tx`update vehicle_photos set sort_order = ${op === 'up' ? idx - 1 : idx + 1} where id = ${photoId}`;
          await tx`update vehicle_photos set sort_order = ${idx} where id = ${other.id}`;
        });
      }
    }
    if (alt) await sql`update vehicle_photos set alt = ${sql.json(alt)} where id = ${photoId}`;
    await audit(user, `vehicle.photo.${op}`, 'vehicle', p.vehicle_id);
    done();
    return {};
  });
}

export async function saveVehicleRelationsAction(vehicleId: string, data: { serviceIds: string[]; instructors: { id: string; primary: boolean }[] }) {
  return runAction(async () => {
    const user = await requirePermission('fleet.manage');
    const d = z.object({ serviceIds: z.array(id).max(20), instructors: z.array(z.object({ id, primary: z.boolean() })).max(50) }).parse(data);
    await sql.begin(async (tx) => {
      await tx`delete from vehicle_services where vehicle_id = ${id.parse(vehicleId)}`;
      for (const s of d.serviceIds) await tx`insert into vehicle_services (vehicle_id, service_id) values (${vehicleId}, ${s})`;
      await tx`delete from instructor_vehicles where vehicle_id = ${vehicleId}`;
      for (const i of d.instructors) await tx`insert into instructor_vehicles (instructor_id, vehicle_id, is_primary) values (${i.id}, ${vehicleId}, ${i.primary})`;
    });
    await audit(user, 'vehicle.relations', 'vehicle', vehicleId, { after: d });
    done();
    return {};
  });
}

export async function resolveConditionReportAction(reportId: string, note: string) {
  return runAction(async () => {
    const user = await requirePermission('fleet.manage');
    await sql`update vehicle_condition_reports set status = 'resolved', resolution_note = ${z.string().max(500).parse(note) || null}, resolved_by = ${user.id}, resolved_at = now() where id = ${id.parse(reportId)}`;
    await audit(user, 'vehicle.report.resolve', 'vehicle_condition_report', reportId);
    done();
    return {};
  });
}
