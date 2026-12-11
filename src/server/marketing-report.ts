import 'server-only';
import { sql } from './db';
import { analyticsPath } from '@/lib/analytics-events';

/** Aggregates only. The caller must enforce marketing.manage before loading this report. */
export async function getEnquiryReport() {
  const [clicks, pages, bookings] = await Promise.all([
    sql<{ whatsapp: number; phone: number }[]>`
      select count(*) filter (where properties->>'channel' = 'whatsapp')::int as whatsapp,
             count(*) filter (where properties->>'channel' = 'phone')::int as phone
      from analytics_events where event = 'contact_click' and created_at >= now() - interval '30 days'
    `,
    sql<{ path: string; whatsapp: number; phone: number }[]>`
      select path, count(*) filter (where properties->>'channel' = 'whatsapp')::int as whatsapp,
             count(*) filter (where properties->>'channel' = 'phone')::int as phone
      from analytics_events where event = 'contact_click' and created_at >= now() - interval '30 days'
        and path ~ '^/(ka|en|ru)(/|$)' and path !~ '/(manage|review|reset-password|account|admin|instructor)(/|$)'
      group by path order by count(*) desc, path limit 10
    `,
    sql<{ lessons: number; students: number }[]>`
      select count(*)::int as lessons, count(distinct student_id)::int as students from bookings
      where created_at >= now() - interval '30 days' and status in ('confirmed', 'in_progress', 'completed', 'no_show')
    `,
  ]);
  return { ...clicks[0], ...bookings[0], pages: pages.map((p) => ({ ...p, path: analyticsPath(p.path) })) };
}
