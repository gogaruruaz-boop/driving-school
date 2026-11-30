'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { deleteResource, resourcePermission, saveResource } from '@/server/admin/resources';

const key = z.string().regex(/^[a-z_]+$/).max(40);
const idSchema = z.string().max(64).nullable();

export async function saveResourceAction(resource: string, id: string | null, values: Record<string, unknown>) {
  return runAction(async () => {
    const k = key.parse(resource);
    const user = await requirePermission(resourcePermission(k));
    const savedId = await saveResource(k, idSchema.parse(id), z.record(z.string(), z.unknown()).parse(values), user.id);
    await audit(user, `${k}.${id ? 'update' : 'create'}`, k, savedId, { after: values });
    revalidatePath('/[locale]/admin', 'layout');
    revalidatePath('/[locale]', 'layout');
    return { id: savedId };
  });
}

export async function deleteResourceAction(resource: string, id: string) {
  return runAction(async () => {
    const k = key.parse(resource);
    const user = await requirePermission(resourcePermission(k));
    await deleteResource(k, z.string().max(64).parse(id));
    await audit(user, `${k}.delete`, k, id);
    revalidatePath('/[locale]/admin', 'layout');
    return {};
  });
}
