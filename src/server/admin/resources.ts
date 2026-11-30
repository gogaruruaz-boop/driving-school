import 'server-only';
import { z } from 'zod';
import { sql, type Tx } from '../db';
import { DomainError } from '../errors';
import { randomCode } from '../students';
import { RESOURCES, type FieldDef, type ResourceDef } from '@/lib/resources';
import { localToUtc } from '@/lib/time';
import { gelToTetri } from '@/lib/money';
import { normalizePhone } from '@/lib/phone';
import type { Permission } from '@/lib/permissions';
import type { I18nText } from '@/lib/i18n-text';

type Row = Record<string, unknown>;

interface ServerResource {
  table: string;
  permission: Permission;
  idColumn?: string;
  orderBy: string;
  /** Adjust the validated row before writing (derived columns, JSON packing). */
  transform?: (row: Row, isCreate: boolean) => Row | Promise<Row>;
  afterSave?: (tx: Tx, id: string, row: Row, userId: string) => Promise<void>;
  /** Unpack stored values into form fields. */
  unpack?: (row: Row) => Row;
}

const SERVER: Record<string, ServerResource> = {
  services: { table: 'services', permission: 'services.manage', orderBy: 'sort_order, created_at' },
  durations: { table: 'service_durations', permission: 'services.manage', orderBy: 'service_id, sort_order, duration_minutes' },
  locations: { table: 'training_locations', permission: 'services.manage', orderBy: 'sort_order, created_at' },
  packages: { table: 'lesson_packages', permission: 'services.manage', orderBy: 'sort_order, created_at' },
  promo_codes: {
    table: 'promo_codes',
    permission: 'marketing.manage',
    orderBy: 'created_at desc',
    transform: (r) => ({ ...r, code: String(r.code).trim().toUpperCase() }),
  },
  promotions: {
    table: 'promotions',
    permission: 'marketing.manage',
    orderBy: 'priority desc, created_at desc',
    transform: (r) => {
      const conditions: Row = {};
      if ((r.c_weekdays as string[])?.length) conditions.weekdays = (r.c_weekdays as string[]).map(Number);
      if (r.c_time_from) conditions.timeFrom = r.c_time_from;
      if (r.c_time_to) conditions.timeTo = r.c_time_to;
      if (r.c_max_hours_before) conditions.maxHoursBefore = r.c_max_hours_before;
      if (r.c_min_completed_lessons) conditions.minCompletedLessons = r.c_min_completed_lessons;
      if ((r.c_service_ids as string[])?.length) conditions.serviceIds = r.c_service_ids;
      const out: Row = {};
      for (const [k, v] of Object.entries(r)) if (!k.startsWith('c_')) out[k] = v;
      out.conditions = sql.json(conditions as never);
      return out;
    },
    unpack: (r) => {
      const c = (r.conditions ?? {}) as Row;
      return { ...r, c_weekdays: ((c.weekdays as number[]) ?? []).map(String), c_time_from: c.timeFrom ?? null, c_time_to: c.timeTo ?? null, c_max_hours_before: c.maxHoursBefore ?? null, c_min_completed_lessons: c.minCompletedLessons ?? null, c_service_ids: c.serviceIds ?? [] };
    },
  },
  campaigns: { table: 'campaigns', permission: 'marketing.manage', orderBy: 'created_at desc' },
  faqs: { table: 'faqs', permission: 'content.manage', orderBy: 'sort_order, created_at' },
  expense_categories: { table: 'expense_categories', permission: 'finance.manage', idColumn: 'key', orderBy: 'sort_order' },
  expenses: {
    table: 'expenses',
    permission: 'finance.manage',
    orderBy: 'incurred_on desc, created_at desc',
    transform: (r, isCreate) => r,
  },
  customer_tags: { table: 'customer_tags', permission: 'customers.manage', orderBy: 'name' },
  skills: { table: 'skills', permission: 'services.manage', idColumn: 'key', orderBy: 'sort_order' },
  mock_criteria: { table: 'mock_exam_criteria', permission: 'services.manage', idColumn: 'key', orderBy: 'sort_order' },
  vehicles: { table: 'vehicles', permission: 'fleet.manage', orderBy: 'sort_order, code' },
  instructors: {
    table: 'instructors',
    permission: 'instructors.manage',
    orderBy: 'sort_order',
    transform: (r) => ({ ...r, phone: r.phone ? (normalizePhone(String(r.phone)) ?? r.phone) : null, email: r.email || null }),
  },
  maintenance: {
    table: 'vehicle_maintenance',
    permission: 'fleet.manage',
    orderBy: 'performed_on desc',
    afterSave: async (tx, id, row, userId) => {
      // Keep the vehicle's odometer and service markers in sync and book the cost as an expense.
      const vehicleId = String(row.vehicle_id);
      if (row.mileage_km) await tx`update vehicles set mileage_km = greatest(mileage_km, ${row.mileage_km as number}) where id = ${vehicleId}`;
      if (row.type === 'service') await tx`update vehicles set last_service_on = ${row.performed_on as string}, last_service_km = coalesce(${(row.mileage_km as number) ?? null}, last_service_km) where id = ${vehicleId}`;
      if (row.type === 'oil_change') await tx`update vehicles set last_oil_change_km = coalesce(${(row.mileage_km as number) ?? null}, last_oil_change_km) where id = ${vehicleId}`;
      if (row.type === 'inspection' && row.next_due_on) await tx`update vehicles set inspection_due_on = ${row.next_due_on as string} where id = ${vehicleId}`;
      if (row.type === 'insurance' && row.next_due_on) await tx`update vehicles set insurance_expires_on = ${row.next_due_on as string} where id = ${vehicleId}`;
      const cost = Number(row.cost_tetri ?? 0);
      const m = await tx<{ expense_id: string | null }[]>`select expense_id from vehicle_maintenance where id = ${id}`;
      if (cost > 0 && !m[0]?.expense_id) {
        const e = await tx<{ id: string }[]>`
          insert into expenses (category_key, vehicle_id, amount_tetri, incurred_on, description, vendor, created_by)
          values ('maintenance', ${vehicleId}, ${cost}, ${row.performed_on as string}, ${(row.title as string) || (row.type as string)}, ${(row.vendor as string) ?? null}, ${userId})
          returning id
        `;
        await tx`update vehicle_maintenance set expense_id = ${e[0].id} where id = ${id}`;
      } else if (m[0]?.expense_id) {
        await tx`update expenses set amount_tetri = greatest(${cost}, 1), incurred_on = ${row.performed_on as string} where id = ${m[0].expense_id}`;
      }
    },
  },
  gift_certificates: {
    table: 'gift_certificates',
    permission: 'marketing.manage',
    orderBy: 'created_at desc',
    transform: async (r, isCreate) => {
      if (!isCreate) {
        const { initial_tetri: _i, ...rest } = r;
        return rest;
      }
      let code = '';
      for (let i = 0; i < 10; i++) {
        code = `GIFT-${randomCode(8)}`;
        if (!(await sql`select 1 from gift_certificates where code = ${code}`).length) break;
      }
      return { ...r, code, balance_tetri: r.initial_tetri, purchaser_email: r.purchaser_email || null };
    },
  },
};

export function resourceDef(key: string): { def: ResourceDef; server: ServerResource } {
  const def = RESOURCES[key];
  const server = SERVER[key];
  if (!def || !server) throw new DomainError('not_found');
  return { def, server };
}

function fieldValue(f: FieldDef, raw: unknown): unknown {
  const empty = raw === undefined || raw === null || raw === '';
  const fail = (msg: string) => {
    throw new z.ZodError([{ code: 'custom', path: [f.name], message: msg, input: raw }]);
  };
  if (f.type === 'checkbox') return raw === true || raw === 'true' || raw === 'on';
  if (f.type === 'multiselect') {
    const arr = Array.isArray(raw) ? raw.map(String) : [];
    if (f.required && !arr.length) fail('required');
    if (Array.isArray(f.options) && arr.some((v) => !f.options!.includes(v))) fail('invalid');
    if (arr.some((v) => v.length > 60)) fail('invalid');
    return arr;
  }
  if (f.type === 'i18n' || f.type === 'i18n_textarea') {
    const o = (raw && typeof raw === 'object' ? raw : {}) as I18nText;
    const val = { ka: String(o.ka ?? '').trim(), en: String(o.en ?? '').trim(), ru: String(o.ru ?? '').trim() };
    const limit = f.type === 'i18n' ? 300 : 20000;
    if (Object.values(val).some((v) => v.length > limit)) fail('invalid');
    if (f.required && !val.ka) fail('required');
    return sql.json(val);
  }
  if (empty) {
    if (f.required) fail('required');
    if (f.default !== undefined && !f.nullable) return f.default;
    return null;
  }
  const s = String(raw).trim();
  switch (f.type) {
    case 'number': {
      const n = Number(s.replace(',', '.'));
      if (!Number.isFinite(n)) fail('invalid');
      if (f.min !== undefined && n < f.min) fail('invalid');
      if (f.max !== undefined && n > f.max) fail('invalid');
      return Number.isInteger(n) ? n : n;
    }
    case 'money': {
      const n = gelToTetri(s);
      if (!Number.isFinite(n) || n < (f.min ?? 0)) fail('invalid');
      return n;
    }
    case 'date':
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) fail('invalid');
      return s;
    case 'time':
      if (!/^\d{2}:\d{2}$/.test(s)) fail('invalid');
      return s;
    case 'datetime':
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) fail('invalid');
      return new Date(localToUtc(s.slice(0, 10), s.slice(11, 16)));
    case 'color':
      if (!/^#[0-9a-fA-F]{6}$/.test(s)) fail('invalid');
      return s;
    case 'select':
      if (Array.isArray(f.options) && !f.options.includes(s)) fail('invalid');
      if (s.length > 80) fail('invalid');
      return s;
    default:
      if (s.length > (f.maxLength ?? (f.type === 'textarea' ? 5000 : 300))) fail('invalid');
      return s;
  }
}

const UUID_ARRAY_FIELDS = new Set(['service_ids', 'c_service_ids']);

export async function saveResource(key: string, id: string | null, values: Record<string, unknown>, userId: string) {
  const { def, server } = resourceDef(key);
  const isCreate = !id;
  let row: Row = {};
  for (const f of def.fields) {
    if (!isCreate && f.createOnly) continue;
    row[f.name] = fieldValue(f, values[f.name]);
  }
  if (server.transform) row = await server.transform(row, isCreate);
  for (const k of Object.keys(row)) {
    if (UUID_ARRAY_FIELDS.has(k) && Array.isArray(row[k])) row[k] = (row[k] as string[]).length ? sql.array(row[k] as string[], 2950) : null;
  }
  const idCol = server.idColumn ?? 'id';
  if (key === 'expenses' && isCreate) row.created_by = userId;
  if (key === 'maintenance' && isCreate) row.created_by = userId;
  if (key === 'gift_certificates' && isCreate) row.issued_by = userId;
  try {
    return await sql.begin(async (tx) => {
      let savedId: string;
      if (isCreate) {
        const r = await tx<Row[]>`insert into ${tx(server.table)} ${tx(row as never)} returning ${tx(idCol)} as id`;
        savedId = String(r[0].id);
      } else {
        const r = await tx<Row[]>`update ${tx(server.table)} set ${tx(row as never)} where ${tx(idCol)} = ${id} returning ${tx(idCol)} as id`;
        if (!r.length) throw new DomainError('not_found');
        savedId = String(r[0].id);
      }
      if (server.afterSave) await server.afterSave(tx, savedId, row, userId);
      return savedId;
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === '23505') throw new DomainError('conflict');
    if (code === '23514' || code === '22P02' || code === '23502') throw new DomainError('validation');
    throw err;
  }
}

export async function deleteResource(key: string, id: string) {
  const { def, server } = resourceDef(key);
  if (!def.deletable) throw new DomainError('forbidden');
  try {
    await sql`delete from ${sql(server.table)} where ${sql(server.idColumn ?? 'id')} = ${id}`;
  } catch (err) {
    if ((err as { code?: string }).code === '23503') throw new DomainError('in_use');
    throw err;
  }
}

export async function listResource(key: string, where?: { column: string; value: string }) {
  const { server } = resourceDef(key);
  const rows = await sql<Row[]>`
    select * from ${sql(server.table)}
    ${where ? sql`where ${sql(where.column)} = ${where.value}` : sql``}
    order by ${sql.unsafe(server.orderBy)} limit 500
  `;
  return rows.map((r) => {
    const out = server.unpack ? server.unpack(r) : r;
    if (server.idColumn) out.id = out[server.idColumn];
    return out;
  });
}

export function resourcePermission(key: string): Permission {
  return resourceDef(key).server.permission;
}

/** Option lists for 'dynamic:*' fields. */
export async function dynamicOptions(locale: 'ka' | 'en' | 'ru') {
  const { t18n } = await import('@/lib/i18n-text');
  const [services, vehicles, instructors, categories] = await Promise.all([
    sql<{ id: string; name: I18nText }[]>`select id, name from services order by sort_order`,
    sql<{ id: string; label: string }[]>`select id, brand || ' ' || model || ' #' || code as label from vehicles order by sort_order, code`,
    sql<{ id: string; name: I18nText }[]>`select id, display_name as name from instructors order by sort_order`,
    sql<{ key: string; name: I18nText }[]>`select key, name from expense_categories where is_active order by sort_order`,
  ]);
  return {
    services: services.map((s) => ({ value: s.id, label: t18n(s.name, locale) })),
    vehicles: vehicles.map((v) => ({ value: v.id, label: v.label })),
    instructors: instructors.map((i) => ({ value: i.id, label: t18n(i.name, locale) })),
    expense_categories: categories.map((c) => ({ value: c.key, label: t18n(c.name, locale) })),
  } as Record<string, { value: string; label: string }[]>;
}
