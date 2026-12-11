import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/server/db';
import { rateLimitByIp } from '@/server/rate-limit';
import { analyticsBodySchema } from '@/lib/analytics-schema';

/** First-party, consent-gated funnel analytics. Stores no personal data. */
export async function POST(req: NextRequest) {
  if (req.cookies.get('ds_consent')?.value !== 'analytics') return new NextResponse(null, { status: 204 });
  if (!(await rateLimitByIp('analytics', 120, 60))) return new NextResponse(null, { status: 204 });
  const parsed = analyticsBodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 204 });
  const e = parsed.data;
  await sql`
    insert into analytics_events (session_id, event, path, locale, properties, utm, referrer)
    values (${e.session ?? null}, ${e.event}, ${e.path ?? null}, ${e.locale ?? null}, ${sql.json((e.properties ?? {}) as never)},
      ${e.utm ? sql.json(e.utm) : null}, ${e.referrer ?? null})
  `;
  return new NextResponse(null, { status: 204 });
}
