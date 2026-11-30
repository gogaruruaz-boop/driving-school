import type { MetadataRoute } from 'next';
import { sql } from '@/server/db';
import { env } from '@/server/env';
import { locales } from '@/lib/locales';

export const dynamic = 'force-dynamic';

const STATIC_PATHS = ['', '/vehicles', '/stage-1', '/stage-2', '/mock-exam', '/pricing', '/packages', '/instructors', '/about', '/faq', '/contacts', '/booking', '/gift-certificates', '/terms', '/privacy', '/cancellation-policy'];

function entry(path: string, lastModified?: Date, priority = 0.6): MetadataRoute.Sitemap[number] {
  return {
    url: `${env.siteUrl}/ka${path}`,
    lastModified,
    priority,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${env.siteUrl}/${l}${path}`])) },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const out = STATIC_PATHS.map((p) => entry(p, undefined, p === '' ? 1 : p === '/booking' ? 0.9 : 0.7));
  try {
    const [vehicles, campaigns] = await Promise.all([
      sql<{ slug: string; updated_at: Date }[]>`select slug, updated_at from vehicles where is_active order by sort_order`,
      sql<{ slug: string; updated_at: Date }[]>`
        select slug, updated_at from campaigns where is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
      `,
    ]);
    for (const v of vehicles) out.push(entry(`/vehicles/${v.slug}`, v.updated_at, 0.7));
    for (const c of campaigns) out.push(entry(`/offers/${c.slug}`, c.updated_at, 0.5));
  } catch {
    // Database unavailable: static pages only.
  }
  return out;
}
