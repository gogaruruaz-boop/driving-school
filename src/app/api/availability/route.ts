import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { sql } from '@/server/db';
import { getSettings } from '@/server/settings';
import { rateLimitByIp } from '@/server/rate-limit';
import { loadAvailabilityContext } from '@/server/booking/context';
import { getDaySlots, type SlotQuery } from '@/server/booking/engine';
import { addDays, daysInMonth, isValidLocalDate, toLocalDate } from '@/lib/time';

export const dynamic = 'force-dynamic';

const query = z.object({
  service: z.uuid(),
  transmission: z.enum(['manual', 'automatic']),
  duration: z.coerce.number().int().min(15).max(480),
  vehicle: z.uuid().optional().or(z.literal('')),
  instructor: z.uuid().optional().or(z.literal('')),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  date: z.string().optional(),
  exclude: z.uuid().optional(),
});

/**
 * Public availability. Returns only times — never names or personal data.
 *  ?month=YYYY-MM → { days: { 'YYYY-MM-DD': slotCount } }
 *  ?date=YYYY-MM-DD → { slots: [{ start, end }] }
 */
export async function GET(req: NextRequest) {
  if (!(await rateLimitByIp('availability', 240, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const parsed = query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const q = parsed.data;
  const settings = await getSettings();
  const slotQuery: SlotQuery = {
    transmission: q.transmission,
    durationMinutes: q.duration,
    vehicleId: q.vehicle || null,
    instructorId: q.instructor || null,
    excludeReservationIds: q.exclude ? [q.exclude] : undefined,
  };
  const headers = { 'Cache-Control': 'no-store' };

  if (q.date) {
    if (!isValidLocalDate(q.date)) return NextResponse.json({ error: 'invalid_date' }, { status: 400 });
    const ctx = await loadAvailabilityContext(sql, { serviceId: q.service, fromLocal: q.date, toLocal: q.date, rules: settings.booking });
    const slots = getDaySlots(ctx, slotQuery, q.date).map((s) => ({
      start: new Date(s.start).toISOString(),
      end: new Date(s.end).toISOString(),
      vehicles: [...new Set(s.options.map((o) => o.vehicleId))].length,
    }));
    return NextResponse.json({ slots }, { headers });
  }

  const today = toLocalDate(Date.now());
  const first = q.month ? `${q.month}-01` : `${today.slice(0, 7)}-01`;
  const last = addDays(first, daysInMonth(first) - 1);
  const maxDate = addDays(today, settings.booking.maxAdvanceDays);
  const from = first < today ? today : first;
  const to = last > maxDate ? maxDate : last;
  const days: Record<string, number> = {};
  if (from <= to) {
    const ctx = await loadAvailabilityContext(sql, { serviceId: q.service, fromLocal: from, toLocal: to, rules: settings.booking });
    for (let d = from; d <= to; d = addDays(d, 1)) days[d] = getDaySlots(ctx, slotQuery, d).length;
  }
  return NextResponse.json({ days, today, maxDate }, { headers });
}
