import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { rawSql, resetDatabase } from './helpers';
import { getEnquiryReport } from '@/server/marketing-report';
import { SERVICES } from '../../scripts/seed-data';

const db = rawSql();
beforeAll(async () => { await resetDatabase(); });
afterAll(async () => { await db.end(); });

describe('local SEO content and enquiry report', () => {
  it('upgrades known city copy while preserving owner edits, prices and an existing review URL', async () => {
    const before = await db`select id, price_tetri from service_durations order by id`;
    await db`update services set description = jsonb_build_object('ka', 'Owner-approved custom copy', 'en', 'You drive in real traffic with your instructor. Lessons are counted in routes, not hours: one route is one lesson, and you complete 4 routes in total.', 'ru', 'Custom translation') where key = 'stage2'`;
    await db`update business_settings set data = jsonb_set(data, '{contact,googleReviewUrl}', '"https://example.test/owner-review"') where id = 1`;
    const migration = readFileSync('supabase/migrations/20261219000000_local_seo_content.sql', 'utf8');
    await db.unsafe(migration);
    const [service] = await db`select description from services where key = 'stage2'`;
    expect(service.description.ka).toBe('Owner-approved custom copy');
    expect(service.description.en).toBe(SERVICES.find((s) => s.key === 'stage2')!.description.en);
    expect(service.description.ru).toBe('Custom translation');
    expect(await db`select id, price_tetri from service_durations order by id`).toEqual(before);
    const [settings] = await db`select data#>>'{contact,googleReviewUrl}' as review from business_settings where id = 1`;
    expect(settings.review).toBe('https://example.test/owner-review');
    await db`update business_settings set data = jsonb_set(data, '{contact,googleReviewUrl}', '""') where id = 1`;
    await db.unsafe(migration);
    const [filled] = await db`select data#>>'{contact,googleReviewUrl}' as review from business_settings where id = 1`;
    expect(filled.review).toBe('https://g.page/r/CWtfR0Fo80UUEAI/review');
  });

  it('counts contact clicks once, excludes old events and keeps token paths out of the page report', async () => {
    await db`delete from analytics_events`;
    await db`insert into analytics_events(event, path, properties, created_at) values
      ('contact_click', '/ka', '{"channel":"whatsapp"}', now()),
      ('chooser_contact', '/ka', '{"channel":"whatsapp"}', now()),
      ('contact_click', '/ka/contacts', '{"channel":"phone"}', now()),
      ('contact_click', '/ka/manage/private-token', '{"channel":"phone"}', now()),
      ('contact_click', '/ka', '{"channel":"whatsapp"}', now() - interval '31 days')`;
    const report = await getEnquiryReport();
    expect(report.whatsapp).toBe(1);
    expect(report.phone).toBe(2);
    expect(report.lessons).toBe(0);
    expect(report.students).toBe(0);
    expect(report.pages).toEqual([
      { path: '/ka', whatsapp: 1, phone: 0 },
      { path: '/ka/contacts', whatsapp: 0, phone: 1 },
    ]);
  });
});
