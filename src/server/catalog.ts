import 'server-only';
import { cache } from 'react';
import { sql } from './db';
import { getSettings } from './settings';
import { earliestSlot, type Transmission } from './booking/engine';
import { loadAvailabilityContext } from './booking/context';
import { addDays, toLocalDate } from '@/lib/time';
import type { I18nText } from '@/lib/i18n-text';

export interface PublicService {
  id: string;
  key: string;
  slug: string;
  name: I18nText;
  shortDescription: I18nText;
  description: I18nText;
  locationKind: 'closed_course' | 'city';
  isMockExam: boolean;
  /** How the price is counted: per hour (training ground), per route (city) or per lesson. */
  unit: 'lesson' | 'hour' | 'route';
  durations: { id: string; minutes: number; priceTetri: number; transmission: Transmission | null }[];
  fromPriceTetri: number | null;
  locations: { id: string; name: I18nText }[];
}

export const getPublicServices = cache(async (): Promise<PublicService[]> => {
  const rows = await sql<{
    id: string;
    key: string;
    slug: string;
    name: I18nText;
    short_description: I18nText;
    description: I18nText;
    location_kind: 'closed_course' | 'city';
    is_mock_exam: boolean;
    billing_unit: 'lesson' | 'hour' | 'route';
    durations: { id: string; minutes: number; priceTetri: number; transmission: Transmission | null }[];
    locations: { id: string; name: I18nText }[];
  }[]>`
    select s.id, s.key, s.slug, s.name, s.short_description, s.description, s.location_kind, s.is_mock_exam, s.billing_unit,
      coalesce((select json_agg(json_build_object('id', d.id, 'minutes', d.duration_minutes, 'priceTetri', d.price_tetri, 'transmission', d.transmission)
        order by d.sort_order, d.duration_minutes) from service_durations d where d.service_id = s.id and d.is_active), '[]') as durations,
      coalesce((select json_agg(json_build_object('id', l.id, 'name', l.name) order by sl.is_default desc, l.sort_order)
        from service_locations sl join training_locations l on l.id = sl.location_id where sl.service_id = s.id and l.is_active), '[]') as locations
    from services s where s.is_active and s.is_public order by s.sort_order
  `;
  return rows.map((r) => ({
    id: r.id,
    key: r.key,
    slug: r.slug,
    name: r.name,
    shortDescription: r.short_description,
    description: r.description,
    locationKind: r.location_kind,
    isMockExam: r.is_mock_exam,
    unit: r.billing_unit,
    durations: r.durations,
    fromPriceTetri: r.durations.length ? Math.min(...r.durations.map((d) => d.priceTetri)) : null,
    locations: r.locations,
  }));
});

export interface PublicVehicle {
  id: string;
  code: string;
  slug: string;
  brand: string;
  model: string;
  year: number | null;
  transmission: Transmission;
  color: I18nText;
  colorHex: string | null;
  licensePlate: string | null;
  fuelType: string | null;
  seats: number;
  description: I18nText;
  specs: { label: I18nText; value: I18nText }[];
  renderShape: 'sedan' | 'liftback' | 'hatchback';
  bookable: boolean;
  isDemo: boolean;
  serviceIds: string[];
  photos: { id: string; url: string; alt: I18nText; width: number | null; height: number | null }[];
  instructorIds: string[];
}

export function mediaUrl(m: { id: string; storage: string; url: string | null }) {
  return m.storage === 'database' ? `/api/media/${m.id}` : (m.url ?? `/api/media/${m.id}`);
}

export const getPublicVehicles = cache(async (): Promise<PublicVehicle[]> => {
  const rows = await sql<{
    id: string;
    code: string;
    slug: string;
    brand: string;
    model: string;
    year: number | null;
    transmission: Transmission;
    color: I18nText;
    color_hex: string | null;
    license_plate: string | null;
    fuel_type: string | null;
    seats: number;
    description: I18nText;
    specs: { label: I18nText; value: I18nText }[];
    render_shape: PublicVehicle['renderShape'];
    is_bookable: boolean;
    is_demo: boolean;
    service_ids: string[];
    instructor_ids: string[];
    photos: { id: string; storage: string; url: string | null; alt: I18nText; width: number | null; height: number | null }[];
  }[]>`
    select v.id, v.code, v.slug, v.brand, v.model, v.year, v.transmission, v.color, v.color_hex, v.license_plate, v.fuel_type, v.seats,
      v.description, v.specs, v.render_shape, v.is_bookable, v.is_demo,
      array(select vs.service_id from vehicle_services vs where vs.vehicle_id = v.id) as service_ids,
      array(select iv.instructor_id from instructor_vehicles iv join instructors i on i.id = iv.instructor_id where iv.vehicle_id = v.id and i.is_active and i.is_public) as instructor_ids,
      coalesce((select json_agg(json_build_object('id', m.id, 'storage', m.storage, 'url', m.url, 'alt', vp.alt, 'width', m.width, 'height', m.height)
        order by vp.is_primary desc, vp.sort_order) from vehicle_photos vp join media_files m on m.id = vp.media_id where vp.vehicle_id = v.id), '[]') as photos
    from vehicles v where v.is_active order by v.sort_order, v.code
  `;
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    slug: r.slug,
    brand: r.brand,
    model: r.model,
    year: r.year,
    transmission: r.transmission,
    color: r.color,
    colorHex: r.color_hex,
    licensePlate: r.license_plate,
    fuelType: r.fuel_type,
    seats: r.seats,
    description: r.description,
    specs: Array.isArray(r.specs) ? r.specs : [],
    renderShape: r.render_shape,
    bookable: r.is_bookable,
    isDemo: r.is_demo,
    serviceIds: r.service_ids,
    instructorIds: r.instructor_ids,
    photos: r.photos.map((p) => ({ id: p.id, url: mediaUrl(p), alt: p.alt, width: p.width, height: p.height })),
  }));
});

export interface PublicInstructor {
  id: string;
  slug: string;
  name: I18nText;
  bio: I18nText;
  photoUrl: string | null;
  transmissions: Transmission[];
  languages: string[];
  serviceIds: string[];
  vehicleIds: string[];
  isDemo: boolean;
}

export const getPublicInstructors = cache(async (): Promise<PublicInstructor[]> => {
  const rows = await sql<{
    id: string;
    slug: string;
    display_name: I18nText;
    bio: I18nText;
    transmissions: Transmission[];
    languages: string[];
    is_demo: boolean;
    service_ids: string[];
    vehicle_ids: string[];
    photo_id: string | null;
    photo_storage: string | null;
    photo_url: string | null;
  }[]>`
    select i.id, i.slug, i.display_name, i.bio, i.transmissions, i.languages, i.is_demo,
      array(select s.service_id from instructor_services s where s.instructor_id = i.id) as service_ids,
      array(select iv.vehicle_id from instructor_vehicles iv where iv.instructor_id = i.id) as vehicle_ids,
      m.id as photo_id, m.storage as photo_storage, m.url as photo_url
    from instructors i left join media_files m on m.id = i.photo_media_id
    where i.is_active and i.is_public order by i.sort_order
  `;
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.display_name,
    bio: r.bio,
    photoUrl: r.photo_id ? mediaUrl({ id: r.photo_id, storage: r.photo_storage!, url: r.photo_url }) : null,
    transmissions: r.transmissions,
    languages: r.languages,
    serviceIds: r.service_ids,
    vehicleIds: r.vehicle_ids,
    isDemo: r.is_demo,
  }));
});

/**
 * Instructors to present on public pages: none unless the school shows instructors (`site.showInstructors`),
 * and placeholder (demo) profiles are never shown as real people.
 */
export async function getShowcaseInstructors(): Promise<PublicInstructor[]> {
  const settings = await getSettings();
  if (!settings.site.showInstructors) return [];
  return (await getPublicInstructors()).filter((i) => !i.isDemo);
}

export const getPackages = cache(async () => {
  return sql<{
    id: string;
    slug: string;
    name: I18nText;
    description: I18nText;
    service_id: string | null;
    transmission: Transmission | null;
    lessons_count: number;
    duration_minutes: number;
    price_tetri: number;
    validity_days: number;
    is_demo: boolean;
    single_price_tetri: number | null;
    unit: 'lesson' | 'hour' | 'route';
  }[]>`
    select p.id, p.slug, p.name, p.description, p.service_id, p.transmission, p.lessons_count, p.duration_minutes, p.price_tetri,
      p.validity_days, p.is_demo, coalesce((select s.billing_unit from services s where s.id = p.service_id), 'lesson') as unit,
      (select min(d.price_tetri) from service_durations d where d.service_id = p.service_id and d.duration_minutes = p.duration_minutes and d.is_active) as single_price_tetri
    from lesson_packages p where p.is_active and p.is_public order by p.sort_order
  `;
});

/** Regular opening hours of the school (weekday 1 = Monday … 7 = Sunday), for structured data. */
export const getBusinessHours = cache(async () =>
  sql<{ weekday: number; start: string; end: string }[]>`
    select weekday, to_char(start_time, 'HH24:MI') as start, to_char(end_time, 'HH24:MI') as end
    from availability_schedules
    where resource_type = 'business' and valid_from is null and valid_to is null
    order by weekday, start_time
  `,
);

export const getFaqs = cache(async () => sql<{ id: string; question: I18nText; answer: I18nText; is_demo: boolean }[]>`
  select id, question, answer, is_demo from faqs where is_active order by sort_order, created_at
`);

export const getLocations = cache(async () => sql<{
  id: string;
  slug: string;
  name: I18nText;
  address: I18nText;
  description: I18nText;
  kind: string;
  map_url: string | null;
  latitude: string | null;
  longitude: string | null;
  is_demo: boolean;
}[]>`
  select id, slug, name, address, description, kind, map_url, latitude::text, longitude::text, is_demo
  from training_locations where is_active order by sort_order
`);

export const getPublishedReviews = cache(async (limit = 6) => {
  const [reviews, stats] = await Promise.all([
    sql<{ id: string; display_name: string; comment: string | null; rating_overall: number; rating_instructor: number; rating_cleanliness: number; published_at: Date; service_name: I18nText }[]>`
      select r.id, r.display_name, r.comment, r.rating_overall, r.rating_instructor, r.rating_cleanliness, r.published_at, s.name as service_name
      from reviews r join bookings b on b.id = r.booking_id join services s on s.id = b.service_id
      where r.status = 'published' order by r.published_at desc limit ${limit}
    `,
    sql<{ count: number; avg: string | null }[]>`select count(*)::int as count, round(avg(rating_overall), 1)::text as avg from reviews where status = 'published'`,
  ]);
  return { reviews, count: stats[0].count, average: stats[0].avg ? Number(stats[0].avg) : null };
});

export const getContent = cache(async (keys: string[], preview = false) => {
  const rows = await sql<{ key: string; value: I18nText; draft_value: I18nText | null }[]>`
    select key, value, draft_value from content_entries where key = any(${keys})
  `;
  return Object.fromEntries(rows.map((r) => [r.key, preview && r.draft_value ? r.draft_value : r.value])) as Record<string, I18nText>;
});

export const getLegalDocument = cache(async (key: string, preview = false) => {
  const rows = await sql<{ title: I18nText; body: I18nText; draft_body: I18nText | null; is_template: boolean; updated_at: Date; version: number }[]>`
    select title, body, draft_body, is_template, updated_at, version from legal_documents where key = ${key} and published_at is not null
  `;
  const d = rows[0];
  if (!d) return null;
  return preview && d.draft_body ? { ...d, body: d.draft_body } : d;
});

// ---------------------------------------------------------------------------------------------
// "Next available" figures for marketing surfaces. Cached for 60 s per server instance; the booking
// flow always re-checks live availability.
// ---------------------------------------------------------------------------------------------
const nextCache = new Map<string, { at: number; value: unknown }>();

async function memo<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = nextCache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await fn();
  nextCache.set(key, { at: Date.now(), value });
  return value;
}

export interface NextSlot {
  start: string;
  serviceId: string;
  durationMinutes: number;
}

export async function nextAvailableForVehicles(serviceKey?: string): Promise<Record<string, NextSlot | null>> {
  return memo(serviceKey ? `vehicles:${serviceKey}` : 'vehicles', 60_000, async () => {
    const settings = await getSettings();
    const [vehicles, services] = await Promise.all([getPublicVehicles(), getPublicServices()]);
    const today = toLocalDate(Date.now());
    const horizon = Math.min(21, settings.booking.maxAdvanceDays);
    const out: Record<string, NextSlot | null> = {};
    for (const v of vehicles) out[v.id] = null;
    for (const s of services) {
      if (serviceKey && s.key !== serviceKey) continue;
      if (!s.durations.length) continue;
      const ctx = await loadAvailabilityContext(sql, { serviceId: s.id, fromLocal: today, toLocal: addDays(today, horizon), rules: settings.booking });
      const minutes = Math.min(...s.durations.map((d) => d.minutes));
      for (const v of vehicles) {
        if (!v.bookable || !v.serviceIds.includes(s.id)) continue;
        const slot = earliestSlot(ctx, { transmission: v.transmission, durationMinutes: minutes, vehicleId: v.id }, today, horizon);
        if (slot && (!out[v.id] || slot.start < Date.parse(out[v.id]!.start))) {
          out[v.id] = { start: new Date(slot.start).toISOString(), serviceId: s.id, durationMinutes: minutes };
        }
      }
    }
    return out;
  });
}

export async function earliestByTransmission(): Promise<Record<Transmission, NextSlot | null>> {
  return memo('transmissions', 60_000, async () => {
    const settings = await getSettings();
    const services = await getPublicServices();
    const today = toLocalDate(Date.now());
    const horizon = Math.min(21, settings.booking.maxAdvanceDays);
    const out: Record<Transmission, NextSlot | null> = { manual: null, automatic: null };
    for (const s of services.filter((x) => !x.isMockExam)) {
      if (!s.durations.length) continue;
      const ctx = await loadAvailabilityContext(sql, { serviceId: s.id, fromLocal: today, toLocal: addDays(today, horizon), rules: settings.booking });
      const minutes = Math.min(...s.durations.map((d) => d.minutes));
      for (const t of ['manual', 'automatic'] as const) {
        const slot = earliestSlot(ctx, { transmission: t, durationMinutes: minutes }, today, horizon);
        if (slot && (!out[t] || slot.start < Date.parse(out[t]!.start))) {
          out[t] = { start: new Date(slot.start).toISOString(), serviceId: s.id, durationMinutes: minutes };
        }
      }
    }
    return out;
  });
}
