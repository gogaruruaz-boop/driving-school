'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sellPackage } from '@/server/packages';

export async function sellPackageAction(raw: { studentId: string; packageId: string; method: string }) {
  return runAction(async () => {
    const user = await requirePermission('payments.record');
    const d = z.object({ studentId: z.uuid(), packageId: z.uuid(), method: z.enum(['cash', 'card_on_site', 'bank_transfer']) }).parse(raw);
    const id = await sellPackage(d.studentId, d.packageId, d.method, user);
    await audit(user, 'package.sell', 'package_purchase', id, { after: d });
    revalidatePath('/[locale]/admin', 'layout');
    return { id };
  });
}
