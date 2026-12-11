import crypto from 'node:crypto';
import postgres from 'postgres';
import { PERMISSIONS, ROLES, ROLE_NAMES, ROLE_PERMISSIONS, STAFF_ROLES } from '../src/lib/permissions';
import { settingsSchema } from '../src/lib/settings-schema';
import { DEFAULT_TEMPLATES, TEMPLATE_KEYS } from '../src/server/notifications/templates';
import { hashPassword } from '../src/server/auth/password';
import { cleanDatabaseUrl, sslOption } from '../src/lib/database-url';
import {
  BUSINESS_HOURS,
  CONTENT,
  DURATIONS,
  EXPENSE_CATEGORIES,
  FAQS,
  INSTRUCTOR_BIO,
  INSTRUCTORS,
  INITIAL_BUSINESS_SETTINGS,
  LEGAL,
  LOCATIONS,
  MOCK_CRITERIA,
  PACKAGES,
  SERVICE_LOCATIONS,
  SERVICES,
  SKILLS,
  VEHICLES,
} from './seed-data';

export interface SeedOptions {
  demoUsers?: boolean;
  log?: (msg: string) => void;
}

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function code(n: number) {
  const b = crypto.randomBytes(n);
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join('');
}

export async function seed(databaseUrl: string, opts: SeedOptions = {}) {
  const log = opts.log ?? console.log;
  const sql = postgres(cleanDatabaseUrl(databaseUrl), { max: 1, onnotice: () => {}, prepare: false, ssl: sslOption(databaseUrl) });
  try {
    await sql.begin(async (tx) => {
      // Roles & permissions
      for (const [i, role] of ROLES.entries()) {
        await tx`
          insert into roles (key, name, is_staff, sort_order) values (${role}, ${tx.json(ROLE_NAMES[role])}, ${STAFF_ROLES.includes(role)}, ${i})
          on conflict (key) do update set name = excluded.name, is_staff = excluded.is_staff, sort_order = excluded.sort_order
        `;
      }
      for (const p of PERMISSIONS) await tx`insert into permissions (key) values (${p}) on conflict do nothing`;
      await tx`delete from role_permissions`;
      for (const role of ROLES) {
        for (const p of ROLE_PERMISSIONS[role]) await tx`insert into role_permissions (role_key, permission_key) values (${role}, ${p})`;
      }

      // New databases start with confirmed school facts; existing production settings are never overwritten.
      await tx`insert into business_settings (id, data) values (1, ${tx.json(settingsSchema.parse(INITIAL_BUSINESS_SETTINGS) as never)}) on conflict (id) do nothing`;

      // Services, durations and locations
      const serviceIds: Record<string, string> = {};
      for (const [i, s] of SERVICES.entries()) {
        const r = await tx<{ id: string }[]>`
          insert into services (key, slug, name, short_description, description, location_kind, is_mock_exam, billing_unit, sort_order)
          values (${s.key}, ${s.slug}, ${tx.json(s.name)}, ${tx.json(s.short)}, ${tx.json(s.description)}, ${s.location_kind}, ${s.is_mock_exam}, ${s.unit}, ${i})
          on conflict (key) do update set slug = excluded.slug
          returning id
        `;
        serviceIds[s.key] = r[0].id;
        for (const [j, d] of (DURATIONS[s.key] ?? []).entries()) {
          await tx`
            insert into service_durations (service_id, transmission, duration_minutes, price_tetri, sort_order)
            values (${r[0].id}, null, ${d.minutes}, ${d.price}, ${j})
            on conflict (service_id, transmission, duration_minutes) do nothing
          `;
        }
      }
      const locationIds: Record<string, string> = {};
      for (const [i, l] of LOCATIONS.entries()) {
        const r = await tx<{ id: string }[]>`
          insert into training_locations (slug, name, description, address, map_url, kind, capacity, is_demo, sort_order)
          values (${l.slug}, ${tx.json(l.name)}, ${tx.json(l.description)}, ${tx.json(l.address ?? { ka: '', en: '', ru: '' })}, ${l.mapUrl}, ${l.kind}, ${l.capacity}, false, ${i})
          on conflict (slug) do update set slug = excluded.slug
          returning id
        `;
        locationIds[l.slug] = r[0].id;
      }
      for (const [svc, slugs] of Object.entries(SERVICE_LOCATIONS)) {
        for (const [i, slug] of slugs.entries()) {
          await tx`insert into service_locations (service_id, location_id, is_default) values (${serviceIds[svc]}, ${locationIds[slug]}, ${i === 0}) on conflict do nothing`;
        }
      }

      // Vehicles
      const vehicleIds: Record<string, string> = {};
      for (const [i, v] of VEHICLES.entries()) {
        const active = !('active' in v) || v.active;
        const r = await tx<{ id: string }[]>`
          insert into vehicles (code, slug, brand, model, year, transmission, render_shape, color_hex, fuel_type, description,
            allocation_priority, calendar_color, is_demo, sort_order, service_interval_km, oil_change_interval_km, is_active, is_bookable)
          values (${v.code}, ${v.slug}, ${v.brand}, ${v.model}, ${v.year}, ${v.transmission}, ${v.render_shape}, ${v.color_hex}, ${v.fuel_type},
            ${tx.json(v.description)}, ${v.priority}, ${v.calendar_color}, false, ${i}, 15000, 10000, ${active}, ${active})
          on conflict (code) do update set code = excluded.code
          returning id
        `;
        vehicleIds[v.code] = r[0].id;
        for (const sid of Object.values(serviceIds)) {
          await tx`insert into vehicle_services (vehicle_id, service_id) values (${r[0].id}, ${sid}) on conflict do nothing`;
        }
      }

      // Instructors
      const instructorIds: Record<string, string> = {};
      for (const [i, ins] of INSTRUCTORS.entries()) {
        const r = await tx<{ id: string }[]>`
          insert into instructors (slug, display_name, bio, transmissions, languages, calendar_color, compensation_rate_tetri, is_demo, sort_order, can_manage_availability)
          values (${ins.slug}, ${tx.json(ins.name)}, ${tx.json(INSTRUCTOR_BIO)}, ${ins.transmissions as unknown as string[]}, ${ins.languages as unknown as string[]},
            ${ins.color}, ${ins.rate}, true, ${i}, true)
          on conflict (slug) do update set slug = excluded.slug
          returning id
        `;
        instructorIds[ins.slug] = r[0].id;
        for (const sid of Object.values(serviceIds)) {
          await tx`insert into instructor_services (instructor_id, service_id) values (${r[0].id}, ${sid}) on conflict do nothing`;
        }
        for (const [vcode, primary] of ins.vehicles) {
          await tx`insert into instructor_vehicles (instructor_id, vehicle_id, is_primary) values (${r[0].id}, ${vehicleIds[vcode]}, ${primary}) on conflict do nothing`;
        }
        const has = await tx`select 1 from availability_schedules where resource_type = 'instructor' and resource_id = ${r[0].id} limit 1`;
        if (!has.length) {
          for (const [wd, start, end] of ins.schedule) {
            await tx`insert into availability_schedules (resource_type, resource_id, weekday, start_time, end_time) values ('instructor', ${r[0].id}, ${wd}, ${start}, ${end})`;
          }
        }
      }
      const hasBusiness = await tx`select 1 from availability_schedules where resource_type = 'business' limit 1`;
      if (!hasBusiness.length) {
        for (const [wd, start, end] of BUSINESS_HOURS) {
          await tx`insert into availability_schedules (resource_type, resource_id, weekday, start_time, end_time) values ('business', null, ${wd}, ${start}, ${end})`;
        }
      }

      // Packages
      for (const [i, p] of PACKAGES.entries()) {
        await tx`
          insert into lesson_packages (slug, name, description, service_id, lessons_count, duration_minutes, price_tetri, validity_days, is_demo, sort_order)
          values (${p.slug}, ${tx.json(p.name)}, ${tx.json(p.description)}, ${serviceIds[p.service]}, ${p.lessons}, ${p.minutes}, ${p.price}, ${p.validity}, ${p.demo}, ${i})
          on conflict (slug) do nothing
        `;
      }

      // Learning record & mock exam criteria
      for (const [i, [key, name]] of SKILLS.entries()) {
        await tx`insert into skills (key, name, sort_order) values (${key}, ${tx.json(name)}, ${i}) on conflict (key) do nothing`;
      }
      for (const [i, [key, severity, name]] of MOCK_CRITERIA.entries()) {
        await tx`insert into mock_exam_criteria (key, name, severity, sort_order) values (${key}, ${tx.json(name)}, ${severity}, ${i}) on conflict (key) do nothing`;
      }

      // Finance
      for (const [i, [key, vehicleRelated, name]] of EXPENSE_CATEGORIES.entries()) {
        await tx`insert into expense_categories (key, name, is_vehicle_related, sort_order) values (${key}, ${tx.json(name)}, ${vehicleRelated}, ${i}) on conflict (key) do nothing`;
      }

      // Notification templates (sms, email, in_app × 3 locales)
      for (const key of TEMPLATE_KEYS) {
        for (const channel of ['sms', 'email', 'in_app'] as const) {
          for (const locale of ['ka', 'en', 'ru'] as const) {
            const tpl = DEFAULT_TEMPLATES[key][locale];
            await tx`
              insert into notification_templates (key, channel, locale, subject, body)
              values (${key}, ${channel}, ${locale}, ${tpl.subject}, ${tpl.body})
              on conflict (key, channel, locale) do nothing
            `;
          }
        }
      }

      // Content
      const faqCount = await tx<{ n: number }[]>`select count(*)::int as n from faqs`;
      if (!faqCount[0].n) {
        for (const [i, [q, a]] of FAQS.entries()) {
          await tx`insert into faqs (question, answer, sort_order, is_demo) values (${tx.json(q)}, ${tx.json(a)}, ${i}, false)`;
        }
      }
      for (const [key, doc] of Object.entries(LEGAL)) {
        await tx`
          insert into legal_documents (key, title, body, published_at, is_template) values (${key}, ${tx.json(doc.title)}, ${tx.json(doc.body)}, now(), true)
          on conflict (key) do nothing
        `;
      }
      for (const [key, value] of Object.entries(CONTENT)) {
        await tx`insert into content_entries (key, value, published_at) values (${key}, ${tx.json(value)}, now()) on conflict (key) do nothing`;
      }
    });
    log('seeded catalog, schedules, templates and content');

    if (opts.demoUsers) {
      if (process.env.AUTH_PROVIDER === 'supabase') {
        log('AUTH_PROVIDER=supabase: skipping demo users (use `npm run create-owner` instead)');
      } else if (process.env.NODE_ENV === 'production' && !process.env.SEED_DEMO_PASSWORD) {
        log('NODE_ENV=production: skipping demo users (set SEED_DEMO_PASSWORD explicitly to create them)');
      } else {
        await seedDemoUsers(sql, process.env.SEED_DEMO_PASSWORD || 'Demo-Password-2026', log);
      }
    }
  } finally {
    await sql.end();
  }
}

async function seedDemoUsers(sql: postgres.Sql, password: string, log: (m: string) => void) {
  const hash = await hashPassword(password);
  const users: { email: string; name: string; role: string; instructor?: string; student?: boolean }[] = [
    { email: 'owner@demo.local', name: 'Demo Owner', role: 'owner' },
    { email: 'admin@demo.local', name: 'Demo Administrator', role: 'admin' },
    { email: 'reception@demo.local', name: 'Demo Receptionist', role: 'receptionist' },
    { email: 'accountant@demo.local', name: 'Demo Accountant', role: 'accountant' },
    { email: 'instructor1@demo.local', name: 'Instructor 1', role: 'instructor', instructor: 'instructor-1' },
    { email: 'instructor2@demo.local', name: 'Instructor 2', role: 'instructor', instructor: 'instructor-2' },
    { email: 'instructor3@demo.local', name: 'Instructor 3', role: 'instructor', instructor: 'instructor-3' },
    { email: 'student@demo.local', name: 'Demo Student', role: 'student', student: true },
  ];
  for (const u of users) {
    const r = await sql<{ id: string }[]>`
      insert into profiles (email, full_name, role_key) values (${u.email}, ${u.name}, ${u.role})
      on conflict (email) do update set role_key = excluded.role_key
      returning id
    `;
    const id = r[0].id;
    await sql`insert into local_credentials (profile_id, password_hash) values (${id}, ${hash}) on conflict (profile_id) do nothing`;
    if (u.instructor) await sql`update instructors set profile_id = ${id} where slug = ${u.instructor} and profile_id is null`;
    if (u.student) {
      await sql`
        insert into students (profile_id, full_name, phone, email, referral_code, is_demo)
        values (${id}, ${u.name}, '+995000000001', ${u.email}, ${code(7)}, true)
        on conflict do nothing
      `;
    }
  }
  log(`demo users ready (password: ${password === 'Demo-Password-2026' ? 'Demo-Password-2026' : '<SEED_DEMO_PASSWORD>'}): ${users.map((u) => u.email).join(', ')}`);
}
