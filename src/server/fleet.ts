import 'server-only';
import { sql } from './db';
import { addDays, toLocalDate } from '@/lib/time';

export interface VehicleReminder {
  item: 'insurance' | 'inspection' | 'service_date' | 'service_km' | 'oil_km';
  due: string; // date or km
  status: 'overdue' | 'soon';
}

interface VehicleRow {
  id: string;
  mileage_km: number;
  insurance_expires_on: string | null;
  inspection_due_on: string | null;
  service_interval_km: number | null;
  last_service_km: number | null;
  last_service_on: string | null;
  oil_change_interval_km: number | null;
  last_oil_change_km: number | null;
}

/** Date-based reminders 30 days ahead; mileage-based within 1 000 km. */
export function vehicleReminders(v: VehicleRow, today = toLocalDate(Date.now())): VehicleReminder[] {
  const out: VehicleReminder[] = [];
  const soon = addDays(today, 30);
  const byDate = (item: VehicleReminder['item'], d: string | null) => {
    if (!d) return;
    if (d < today) out.push({ item, due: d, status: 'overdue' });
    else if (d <= soon) out.push({ item, due: d, status: 'soon' });
  };
  byDate('insurance', v.insurance_expires_on);
  byDate('inspection', v.inspection_due_on);
  if (v.last_service_on) byDate('service_date', addDays(v.last_service_on, 365));
  const byKm = (item: VehicleReminder['item'], last: number | null, interval: number | null) => {
    if (last === null || !interval) return;
    const due = last + interval;
    if (v.mileage_km >= due) out.push({ item, due: String(due), status: 'overdue' });
    else if (due - v.mileage_km <= 1000) out.push({ item, due: String(due), status: 'soon' });
  };
  byKm('service_km', v.last_service_km, v.service_interval_km);
  byKm('oil_km', v.last_oil_change_km, v.oil_change_interval_km);
  return out;
}

export async function fleetOverview() {
  const monthStart = `${toLocalDate(Date.now()).slice(0, 7)}-01`;
  return sql<(VehicleRow & {
    code: string;
    brand: string;
    model: string;
    year: number | null;
    transmission: string;
    license_plate: string | null;
    is_active: boolean;
    is_bookable: boolean;
    completed_total: number;
    lessons_month: number;
    revenue_total: number;
    fuel_total: number;
    maintenance_total: number;
    open_reports: number;
    in_maintenance: boolean;
  })[]>`
    select v.id, v.code, v.brand, v.model, v.year, v.transmission, v.license_plate, v.is_active, v.is_bookable, v.mileage_km,
      v.insurance_expires_on, v.inspection_due_on, v.service_interval_km, v.last_service_km, v.last_service_on, v.oil_change_interval_km, v.last_oil_change_km,
      (select count(*)::int from bookings b where b.vehicle_id = v.id and b.status = 'completed') as completed_total,
      (select count(*)::int from bookings b where b.vehicle_id = v.id and b.status in ('completed', 'confirmed', 'in_progress') and b.starts_at >= ${monthStart}::date) as lessons_month,
      (select coalesce(sum(a.amount_tetri - round(a.amount_tetri::numeric * p.refunded_tetri / p.amount_tetri)), 0)::int
        from payment_allocations a join payments p on p.id = a.payment_id join bookings b on b.id = a.booking_id
        where b.vehicle_id = v.id and p.status = 'succeeded' and not p.is_test) as revenue_total,
      (select coalesce(sum(amount_tetri), 0)::int from expenses e where e.vehicle_id = v.id and e.category_key = 'fuel') as fuel_total,
      (select coalesce(sum(amount_tetri), 0)::int from expenses e where e.vehicle_id = v.id and e.category_key = 'maintenance') as maintenance_total,
      (select count(*)::int from vehicle_condition_reports r where r.vehicle_id = v.id and r.status <> 'resolved') as open_reports,
      exists(select 1 from availability_exceptions e where e.resource_type = 'vehicle' and e.resource_id = v.id and e.status = 'approved' and now() between e.starts_at and e.ends_at) as in_maintenance
    from vehicles v order by v.sort_order, v.code
  `;
}

/** Cron (daily): notify staff about due/overdue vehicle items, once per vehicle/item/day. */
export async function fleetReminderSweep() {
  const vehicles = await sql<(VehicleRow & { label: string })[]>`
    select id, brand || ' ' || model || ' #' || code as label, mileage_km, insurance_expires_on, inspection_due_on, service_interval_km,
      last_service_km, last_service_on, oil_change_interval_km, last_oil_change_km
    from vehicles where is_active
  `;
  const { notifyStaff } = await import('./notifications/service');
  const today = toLocalDate(Date.now());
  let sent = 0;
  for (const v of vehicles) {
    for (const r of vehicleReminders(v)) {
      await notifyStaff('vehicle_maintenance_due', { vehicle: v.label, item: r.item, due: r.due }, ['fleet.manage'], `fleet:${v.id}:${r.item}:${today}`);
      sent++;
    }
  }
  return sent;
}
