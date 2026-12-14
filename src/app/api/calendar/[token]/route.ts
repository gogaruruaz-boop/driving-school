import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/server/db';
import { sha256 } from '@/server/auth/crypto';
import { buildIcs } from '@/server/booking/manage';
import { rateLimitByIp } from '@/server/rate-limit';
import { t18n, type I18nText } from '@/lib/i18n-text';

/**
 * Private, revocable ICS feed for staff calendar apps (Google/Apple/Outlook subscription).
 * Contains booking references, lesson type, vehicle and location — never student names or contact data.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  if (!(await rateLimitByIp('calendar-feed', 60, 3600))) return new NextResponse('Too many requests', { status: 429 });
  const { token } = await params;
  const clean = token.replace(/\.ics$/, '');
  const feeds = await sql<{ scope: string; resource_id: string | null; label: string | null }[]>`
    select scope, resource_id, label from calendar_feeds where token_hash = ${sha256(clean)} and revoked_at is null
  `;
  const feed = feeds[0];
  if (!feed) return new NextResponse('Not found', { status: 404 });
  const rows = await sql<{ id: string; reference: string; status: string; starts_at: Date; ends_at: Date; service_name: I18nText; vehicle: string; location: I18nText; instructor: I18nText }[]>`
    select b.id, b.reference, b.status, b.starts_at, b.ends_at, s.name as service_name, v.brand || ' ' || v.model || ' #' || v.code as vehicle,
      l.name as location, i.display_name as instructor
    from bookings b join services s on s.id = b.service_id join vehicles v on v.id = b.vehicle_id
    join training_locations l on l.id = b.location_id join instructors i on i.id = b.instructor_id
    where b.status in ('pending', 'confirmed', 'in_progress') and b.starts_at > now() - interval '7 days' and b.starts_at < now() + interval '90 days'
      ${feed.scope === 'vehicle' ? sql`and b.vehicle_id = ${feed.resource_id}` : feed.scope === 'instructor' ? sql`and b.instructor_id = ${feed.resource_id}` : feed.scope === 'location' ? sql`and b.location_id = ${feed.resource_id}` : sql``}
    order by b.starts_at
  `;
  const host = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').hostname;
  const ics = buildIcs(
    rows.map((r) => ({
      uid: `${r.id}@${host}`,
      start: r.starts_at,
      end: r.ends_at,
      title: `${r.reference} · ${t18n(r.service_name, 'ka')}`,
      description: `${r.vehicle} · ${t18n(r.instructor, 'ka')}`,
      location: t18n(r.location, 'ka'),
    })),
    feed.label ?? 'Driving school',
  );
  return new NextResponse(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=300' } });
}
