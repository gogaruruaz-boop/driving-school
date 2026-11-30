/**
 * Availability & allocation engine (pure, no I/O).
 *
 * A slot [start, end) is bookable when there exists a (vehicle, instructor, location) triple such that:
 *  - booking rules allow it (lead time, same-day rules, advance limit, business holidays),
 *  - the business, location, vehicle and instructor schedules cover [start, end),
 *  - no approved exception (holiday, maintenance, leave, block) overlaps [start, end),
 *  - the vehicle and the instructor have no reservation whose buffered range overlaps
 *    [start, end + buffer)  — mirrors the database exclusion constraints,
 *  - the location has free capacity during [start, end).
 *
 * The database remains the source of truth: holds are created inside a transaction that re-runs this
 * engine on fresh data and is protected by EXCLUDE constraints.
 */
import { isoWeekday, localToUtc, timeToMinutes, toLocalDate, toLocalTime, addDays } from '@/lib/time';
import type { BookingRules } from '@/lib/settings-schema';

export type Transmission = 'manual' | 'automatic';
export type ResourceType = 'business' | 'location' | 'instructor' | 'vehicle';

export interface EngineVehicle {
  id: string;
  code: string;
  transmission: Transmission;
  serviceIds: string[];
  bookable: boolean;
  priority: number;
}

export interface EngineInstructor {
  id: string;
  transmissions: Transmission[];
  serviceIds: string[];
  vehicleIds: string[];
  primaryVehicleIds: string[];
  sortOrder: number;
}

export interface EngineLocation {
  id: string;
  capacity: number;
}

export interface WeeklyWindow {
  weekday: number; // ISO 1..7
  start: string; // HH:mm(:ss)
  end: string;
  validFrom?: string | null; // YYYY-MM-DD
  validTo?: string | null;
}

export interface ExceptionBlock {
  resourceType: ResourceType;
  resourceId: string | null;
  start: number; // epoch ms
  end: number;
}

export interface Reservation {
  id: string;
  vehicleId: string;
  instructorId: string;
  locationId: string;
  studentId: string | null;
  start: number;
  end: number;
  blockEnd: number; // end + buffer
}

export interface AvailabilityContext {
  now: number;
  rules: BookingRules;
  serviceId: string;
  /** Locations where this service can take place, default first. */
  locations: EngineLocation[];
  vehicles: EngineVehicle[];
  instructors: EngineInstructor[];
  schedules: {
    business: WeeklyWindow[];
    location: Record<string, WeeklyWindow[]>;
    instructor: Record<string, WeeklyWindow[]>;
    vehicle: Record<string, WeeklyWindow[]>;
  };
  exceptions: ExceptionBlock[];
  reservations: Reservation[];
}

export interface SlotQuery {
  transmission: Transmission;
  durationMinutes: number;
  vehicleId?: string | null;
  instructorId?: string | null;
  locationId?: string | null;
  /** Bookings to ignore (e.g. the booking being rescheduled). */
  excludeReservationIds?: string[];
  /** Skip lead-time / advance rules (staff bookings). */
  ignoreBookingWindow?: boolean;
}

export interface SlotOption {
  vehicleId: string;
  instructorId: string;
  locationId: string;
}

export interface Slot {
  start: number;
  end: number;
  options: SlotOption[];
}

export interface AllocationHistory {
  lastVehicleId?: string | null;
  lastInstructorId?: string | null;
}

const MIN = 60_000;

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

function windowsForDate(windows: WeeklyWindow[] | undefined, localDate: string): WeeklyWindow[] {
  if (!windows) return [];
  const wd = isoWeekday(localDate);
  return windows.filter(
    (w) => w.weekday === wd && (!w.validFrom || w.validFrom <= localDate) && (!w.validTo || w.validTo >= localDate),
  );
}

/** True when [startMin, endMin) (minutes since local midnight) fits inside one window. */
function covered(windows: WeeklyWindow[], startMin: number, endMin: number) {
  return windows.some((w) => timeToMinutes(w.start) <= startMin && timeToMinutes(w.end) >= endMin);
}

function blocked(ctx: AvailabilityContext, type: ResourceType, id: string | null, start: number, end: number) {
  return ctx.exceptions.some(
    (e) => e.resourceType === type && (type === 'business' || e.resourceId === id) && overlaps(e.start, e.end, start, end),
  );
}

/** Opening windows of the business for a local date (empty when closed). */
export function businessWindows(ctx: AvailabilityContext, localDate: string): WeeklyWindow[] {
  return windowsForDate(ctx.schedules.business, localDate);
}

/** Validates booking-window rules (lead time, same-day cutoff, advance limit). */
export function withinBookingWindow(ctx: AvailabilityContext, start: number): boolean {
  const { rules, now } = ctx;
  if (start < now + rules.minLeadMinutes * MIN) return false;
  if (start > now + rules.maxAdvanceDays * 86_400_000) return false;
  const today = toLocalDate(now);
  if (toLocalDate(start) === today) {
    if (!rules.sameDayBooking) return false;
    if (toLocalTime(now) > rules.sameDayCutoff) return false;
  }
  return true;
}

/** All valid (vehicle, instructor, location) triples for a specific start instant. */
export function findOptions(ctx: AvailabilityContext, query: SlotQuery, start: number): SlotOption[] {
  const duration = query.durationMinutes * MIN;
  const end = start + duration;
  const blockEnd = end + ctx.rules.bufferMinutes * MIN;
  const localDate = toLocalDate(start);
  if (toLocalDate(end - 1) !== localDate) return [];
  const startMin = timeToMinutes(toLocalTime(start));
  const endMin = startMin + query.durationMinutes;

  if (!query.ignoreBookingWindow && !withinBookingWindow(ctx, start)) return [];

  // Business opening hours and holidays.
  if (!covered(windowsForDate(ctx.schedules.business, localDate), startMin, endMin)) return [];
  if (blocked(ctx, 'business', null, start, end)) return [];

  const excluded = new Set(query.excludeReservationIds ?? []);
  const active = ctx.reservations.filter((r) => !excluded.has(r.id));

  const locations = ctx.locations.filter((l) => !query.locationId || l.id === query.locationId);
  const validLocations = locations.filter((loc) => {
    const ws = ctx.schedules.location[loc.id];
    if (ws && ws.length && !covered(windowsForDate(ws, localDate), startMin, endMin)) return false;
    if (blocked(ctx, 'location', loc.id, start, end)) return false;
    const inUse = active.filter((r) => r.locationId === loc.id && overlaps(r.start, r.end, start, end)).length;
    return inUse < loc.capacity;
  });
  if (!validLocations.length) return [];

  const busy = (pick: (r: Reservation) => string, id: string) =>
    active.some((r) => pick(r) === id && overlaps(r.start, r.blockEnd, start, blockEnd));

  const vehicles = ctx.vehicles.filter((v) => {
    if (!v.bookable || v.transmission !== query.transmission) return false;
    if (query.vehicleId && v.id !== query.vehicleId) return false;
    if (!v.serviceIds.includes(ctx.serviceId)) return false;
    const ws = ctx.schedules.vehicle[v.id];
    if (ws && ws.length && !covered(windowsForDate(ws, localDate), startMin, endMin)) return false;
    if (blocked(ctx, 'vehicle', v.id, start, end)) return false;
    return !busy((r) => r.vehicleId, v.id);
  });
  if (!vehicles.length) return [];

  const instructors = ctx.instructors.filter((i) => {
    if (query.instructorId && i.id !== query.instructorId) return false;
    if (!i.transmissions.includes(query.transmission)) return false;
    if (!i.serviceIds.includes(ctx.serviceId)) return false;
    // Instructors must have a working schedule covering the lesson.
    if (!covered(windowsForDate(ctx.schedules.instructor[i.id], localDate), startMin, endMin)) return false;
    if (blocked(ctx, 'instructor', i.id, start, end)) return false;
    return !busy((r) => r.instructorId, i.id);
  });
  if (!instructors.length) return [];

  const options: SlotOption[] = [];
  for (const v of vehicles) {
    for (const i of instructors) {
      if (ctx.rules.enforceInstructorVehicleAssignment && i.vehicleIds.length && !i.vehicleIds.includes(v.id)) continue;
      options.push({ vehicleId: v.id, instructorId: i.id, locationId: validLocations[0].id });
    }
  }
  return options;
}

/** Candidate start instants for a local date, stepping by the configured slot interval. */
export function candidateStarts(ctx: AvailabilityContext, localDate: string, durationMinutes: number): number[] {
  const windows = windowsForDate(ctx.schedules.business, localDate);
  const step = ctx.rules.slotIntervalMinutes;
  const out = new Set<number>();
  for (const w of windows) {
    const open = timeToMinutes(w.start);
    const close = timeToMinutes(w.end);
    const first = Math.ceil(open / step) * step;
    for (let m = first; m + durationMinutes <= close; m += step) {
      out.add(localToUtc(localDate, `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`));
    }
  }
  return [...out].sort((a, b) => a - b);
}

export function getDaySlots(ctx: AvailabilityContext, query: SlotQuery, localDate: string): Slot[] {
  const slots: Slot[] = [];
  for (const start of candidateStarts(ctx, localDate, query.durationMinutes)) {
    const options = findOptions(ctx, query, start);
    if (options.length) slots.push({ start, end: start + query.durationMinutes * MIN, options });
  }
  return slots;
}

export function earliestSlot(ctx: AvailabilityContext, query: SlotQuery, fromLocalDate: string, maxDays: number): Slot | null {
  for (let d = 0; d <= maxDays; d++) {
    const slots = getDaySlots(ctx, query, addDays(fromLocalDate, d));
    if (slots.length) return slots[0];
  }
  return null;
}

/** Minutes already reserved per resource on a local date (used for balanced allocation). */
function loadOnDate(ctx: AvailabilityContext, localDate: string, pick: (r: Reservation) => string) {
  const load = new Map<string, number>();
  for (const r of ctx.reservations) {
    if (toLocalDate(r.start) !== localDate) continue;
    load.set(pick(r), (load.get(pick(r)) ?? 0) + (r.end - r.start) / MIN);
  }
  return load;
}

/**
 * Chooses one option according to the configured allocation strategies.
 * Ordering: instructor continuity → vehicle continuity → vehicle strategy score
 * (balanced load or priority) → instructor's primary vehicle → instructor strategy score → stable tiebreakers.
 */
export function allocate(ctx: AvailabilityContext, options: SlotOption[], start: number, history: AllocationHistory = {}): SlotOption | null {
  if (!options.length) return null;
  const localDate = toLocalDate(start);
  const vLoad = loadOnDate(ctx, localDate, (r) => r.vehicleId);
  const iLoad = loadOnDate(ctx, localDate, (r) => r.instructorId);
  const vehicle = new Map(ctx.vehicles.map((v) => [v.id, v]));
  const instructor = new Map(ctx.instructors.map((i) => [i.id, i]));
  const { vehicleAllocation, instructorAllocation } = ctx.rules;

  const score = (o: SlotOption): number[] => {
    const v = vehicle.get(o.vehicleId)!;
    const i = instructor.get(o.instructorId)!;
    const instructorContinuity = instructorAllocation === 'continuity' && history.lastInstructorId === o.instructorId ? 0 : 1;
    const vehicleContinuity = vehicleAllocation === 'continuity' && history.lastVehicleId === o.vehicleId ? 0 : 1;
    const primary = i.primaryVehicleIds.includes(o.vehicleId) ? 0 : 1;
    const vScore = vehicleAllocation === 'priority' ? v.priority : (vLoad.get(o.vehicleId) ?? 0);
    const iScore = instructorAllocation === 'priority' ? i.sortOrder : (iLoad.get(o.instructorId) ?? 0);
    return [instructorContinuity, vehicleContinuity, vScore, primary, iScore, v.priority, i.sortOrder];
  };

  const ranked = options
    .map((o) => ({ o, s: score(o), key: `${vehicle.get(o.vehicleId)!.code}:${o.instructorId}` }))
    .sort((a, b) => {
      for (let k = 0; k < a.s.length; k++) if (a.s[k] !== b.s[k]) return a.s[k] - b.s[k];
      return a.key.localeCompare(b.key);
    });
  return ranked[0].o;
}

/**
 * Alternative suggestions when the requested slot is unavailable:
 *  - the same time with a different compatible vehicle / any instructor,
 *  - the nearest free times on the same day,
 *  - the first free times on following days.
 */
export function alternatives(
  ctx: AvailabilityContext,
  query: SlotQuery,
  desiredStart: number,
  limit = 6,
): { sameTimeAnyResource: Slot | null; nearby: Slot[] } {
  let sameTimeAnyResource: Slot | null = null;
  if (query.vehicleId || query.instructorId) {
    const relaxed = { ...query, vehicleId: null, instructorId: null };
    const opts = findOptions(ctx, relaxed, desiredStart);
    if (opts.length) sameTimeAnyResource = { start: desiredStart, end: desiredStart + query.durationMinutes * MIN, options: opts };
  }
  const date = toLocalDate(desiredStart);
  const sameDay = getDaySlots(ctx, query, date).sort((a, b) => Math.abs(a.start - desiredStart) - Math.abs(b.start - desiredStart));
  const nearby: Slot[] = sameDay.slice(0, limit);
  for (let d = 1; nearby.length < limit && d <= 14; d++) {
    for (const s of getDaySlots(ctx, query, addDays(date, d))) {
      if (nearby.length >= limit) break;
      nearby.push(s);
    }
  }
  return { sameTimeAnyResource, nearby: nearby.sort((a, b) => a.start - b.start) };
}
