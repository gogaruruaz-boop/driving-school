'use server';

import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { DomainError } from '@/server/errors';
import { updateLessonStatus } from '@/server/booking/lifecycle';
import { resolveCheckin } from '@/server/checkin';

export async function checkinAction(token: string) {
  return runAction(async () => {
    const user = await requirePermission(['checkin.perform', 'bookings.manage']);
    const b = await resolveCheckin(z.string().min(4).max(120).parse(token), user);
    if (!b) throw new DomainError('booking_not_found');
    await updateLessonStatus(b.id, 'check_in', { kind: 'staff', user }, { instructorId: user.permissions.has('bookings.manage') ? null : user.instructorId });
    await audit(user, 'booking.check_in', 'booking', b.id, { after: { via: 'qr' } });
    return {};
  });
}
