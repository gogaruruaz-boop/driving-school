import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { sql } from '@/server/db';
import { rateLimitByIp } from '@/server/rate-limit';

const ALLOWED = ['page_view', 'booking_started', 'booking_step', 'hold_created', 'hold_failed', 'booking_confirmed', 'waitlist_joined', 'search_submitted'] as const;

const body = z.object({
  event: z.enum(ALLOWED),
  properties: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).optional(),
  path: z.string().max(300).optional(),
  locale: z.string().max(5).optional(),
  session: z.string().max(64).optional(),
  utm: z.record(z.string(), z.string().max(100)).nullable().optional(),
  referrer: z.string().max(200).nullable().optional(),
});

/** First-party, consent-gated funnel analytics. Stores no personal data. */
export async function POST(req: NextRequest) {
  if (!(await rateLimitByIp('analytics', 120, 60))) return new NextResponse(null, { status: 204 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 204 });
  const e = parsed.data;
  await sql`
    insert into analytics_events (session_id, event, path, locale, properties, utm, referrer)
    values (${e.session ?? null}, ${e.event}, ${e.path ?? null}, ${e.locale ?? null}, ${sql.json((e.properties ?? {}) as never)},
      ${e.utm ? sql.json(e.utm) : null}, ${e.referrer ?? null})
  `;
  return new NextResponse(null, { status: 204 });
}
