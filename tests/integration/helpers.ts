import postgres from 'postgres';
import { runMigrations } from '../../scripts/migrate-lib';
import { seed } from '../../scripts/seed-lib';
import { addDays, isoWeekday, localToUtc, toLocalDate } from '@/lib/time';

export const TEST_DB = process.env.TEST_DATABASE_URL!;

export async function resetDatabase(opts: { demoUsers?: boolean } = {}) {
  if (!TEST_DB) throw new Error('TEST_DATABASE_URL is required for integration tests');
  const admin = postgres(TEST_DB, { max: 1, onnotice: () => {} });
  await admin.unsafe(`
    drop schema if exists public cascade;
    create schema public;
    drop schema if exists supabase_migrations cascade;
  `);
  await admin.end();
  await runMigrations(TEST_DB, () => {});
  await seed(TEST_DB, { demoUsers: opts.demoUsers ?? true, log: () => {} });
  // Engine tests use 60-minute city lessons; the seeded catalogue books a city route as 30 minutes.
  const fixture = postgres(TEST_DB, { max: 1, onnotice: () => {} });
  await fixture`
    insert into service_durations (service_id, transmission, duration_minutes, price_tetri, sort_order)
    select id, null, 60, 5000, 1 from services where key = 'stage2'
    on conflict (service_id, transmission, duration_minutes) do nothing
  `;
  // Payment tests exercise the online (test-provider) flow, which the school keeps off by default.
  await fixture`update business_settings set data = jsonb_set(data, '{payments,online}', 'true') where id = 1`;
  // The seed keeps the retired second Jetta inactive; engine tests use it as a second automatic car.
  await fixture`update vehicles set is_active = true, is_bookable = true where code = '003'`;
  await fixture.end();
}

/** Next local date (>= minDaysAhead) that falls on the given ISO weekday. */
export function nextWeekday(weekday: number, minDaysAhead = 3): string {
  let d = addDays(toLocalDate(Date.now()), minDaysAhead);
  while (isoWeekday(d) !== weekday) d = addDays(d, 1);
  return d;
}

export const at = (date: string, time: string) => localToUtc(date, time);

export async function ids() {
  const sql = postgres(TEST_DB, { max: 1, onnotice: () => {} });
  const services = await sql<{ key: string; id: string }[]>`select key, id from services`;
  const vehicles = await sql<{ code: string; id: string }[]>`select code, id from vehicles`;
  const instructors = await sql<{ slug: string; id: string }[]>`select slug, id from instructors`;
  await sql.end();
  return {
    service: Object.fromEntries(services.map((s) => [s.key, s.id])) as Record<'stage1' | 'stage2' | 'mock_exam', string>,
    vehicle: Object.fromEntries(vehicles.map((v) => [v.code, v.id])) as Record<'001' | '002' | '003', string>,
    instructor: Object.fromEntries(instructors.map((i) => [i.slug, i.id])) as Record<string, string>,
  };
}

export function rawSql() {
  return postgres(TEST_DB, { max: 2, onnotice: () => {} });
}
