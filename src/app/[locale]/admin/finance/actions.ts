'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { generateCompensation, setCompensationStatus } from '@/server/compensation';

export async function generateCompensationAction(from: string, to: string) {
  return runAction(async () => {
    const user = await requirePermission('finance.manage');
    const d = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).refine((x) => x.from <= x.to).parse({ from, to });
    const n = await generateCompensation(d.from, d.to, user.id);
    await audit(user, 'compensation.generate', 'instructor_compensation', null, { after: d });
    revalidatePath('/[locale]/admin/finance', 'page');
    return { count: n };
  });
}

export async function compensationStatusAction(id: string, status: 'approved' | 'paid') {
  return runAction(async () => {
    const user = await requirePermission('finance.manage');
    await setCompensationStatus(z.uuid().parse(id), z.enum(['approved', 'paid']).parse(status), user.id);
    await audit(user, `compensation.${status}`, 'instructor_compensation', id);
    revalidatePath('/[locale]/admin/finance', 'page');
    return {};
  });
}
