import { describe, expect, it } from 'vitest';
import { allocate, alternatives, earliestSlot, findOptions, getDaySlots, type AvailabilityContext } from '@/server/booking/engine';
import { bookingRulesSchema } from '@/lib/settings-schema';
import { addDays, localToUtc, toLocalDate } from '@/lib/time';

const SERVICE = 'svc-stage2';
// A Monday far enough in the future so lead-time rules never interfere.
const DAY = '2030-01-07';
const weekdays = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '09:00', end: '20:00' }));

function ctx(overrides: Partial<AvailabilityContext> = {}): AvailabilityContext {
  return {
    now: localToUtc('2030-01-01', '08:00'),
    rules: bookingRulesSchema.parse({ maxAdvanceDays: 365, bufferMinutes: 10, slotIntervalMinutes: 30 }),
    serviceId: SERVICE,
    locations: [{ id: 'city', capacity: 3 }],
    vehicles: [
      { id: 'v1', code: '001', transmission: 'manual', serviceIds: [SERVICE], bookable: true, priority: 10 },
      { id: 'v2', code: '002', transmission: 'automatic', serviceIds: [SERVICE], bookable: true, priority: 20 },
      { id: 'v3', code: '003', transmission: 'automatic', serviceIds: [SERVICE], bookable: true, priority: 30 },
    ],
    instructors: [
      { id: 'i1', transmissions: ['manual', 'automatic'], serviceIds: [SERVICE], vehicleIds: ['v1', 'v2'], primaryVehicleIds: ['v1'], sortOrder: 0 },
      { id: 'i2', transmissions: ['automatic'], serviceIds: [SERVICE], vehicleIds: ['v2', 'v3'], primaryVehicleIds: ['v2'], sortOrder: 1 },
    ],
    schedules: {
      business: weekdays,
      location: {},
      instructor: { i1: weekdays, i2: weekdays },
      vehicle: {},
    },
    exceptions: [],
    reservations: [],
    ...overrides,
  };
}

const at = (time: string, date = DAY) => localToUtc(date, time);
const auto = { transmission: 'automatic' as const, durationMinutes: 60 };

describe('availability engine', () => {
  it('generates slots within business hours on the interval grid', () => {
    const slots = getDaySlots(ctx(), auto, DAY);
    expect(slots[0].start).toBe(at('09:00'));
    expect(slots.at(-1)!.start).toBe(at('19:00'));
    expect(slots).toHaveLength(21);
  });

  it('returns no slots on a closed day (Sunday)', () => {
    expect(getDaySlots(ctx(), auto, addDays(DAY, 6))).toHaveLength(0);
  });

  it('treats each automatic Jetta as an independent resource', () => {
    const options = findOptions(ctx(), auto, at('10:00'));
    expect(new Set(options.map((o) => o.vehicleId))).toEqual(new Set(['v2', 'v3']));
  });

  it('blocks a vehicle for the lesson plus buffer', () => {
    const c = ctx({
      reservations: [{ id: 'b1', vehicleId: 'v2', instructorId: 'i2', locationId: 'city', studentId: null, start: at('10:00'), end: at('11:00'), blockEnd: at('11:10') }],
    });
    // v2 and i2 are busy until 11:10 → at 11:00 only v3 with i1? i1 is not assigned to v3, so no option with v3.
    const at11 = findOptions(c, auto, at('11:00'));
    expect(at11.find((o) => o.vehicleId === 'v2')).toBeUndefined();
    expect(at11.find((o) => o.instructorId === 'i2')).toBeUndefined();
    // i1 can still take v2? No: v2 is busy. i1 + v3 is not an assignment → no options at all.
    expect(at11).toHaveLength(0);
    // At 11:30 both are free again.
    expect(findOptions(c, auto, at('11:30')).length).toBeGreaterThan(0);
  });

  it('respects instructor-vehicle assignments only when enforced', () => {
    const c = ctx({
      reservations: [{ id: 'b1', vehicleId: 'v2', instructorId: 'i2', locationId: 'city', studentId: null, start: at('10:00'), end: at('11:00'), blockEnd: at('11:10') }],
    });
    c.rules = { ...c.rules, enforceInstructorVehicleAssignment: false };
    const options = findOptions(c, auto, at('10:00'));
    expect(options).toEqual([{ vehicleId: 'v3', instructorId: 'i1', locationId: 'city' }]);
  });

  it('excludes vehicles under maintenance', () => {
    const c = ctx({ exceptions: [{ resourceType: 'vehicle', resourceId: 'v2', start: at('00:00'), end: at('23:59') }] });
    const options = findOptions(c, auto, at('12:00'));
    expect(options.every((o) => o.vehicleId === 'v3')).toBe(true);
  });

  it('closes the day for business holidays', () => {
    const c = ctx({ exceptions: [{ resourceType: 'business', resourceId: null, start: at('00:00'), end: at('23:59') }] });
    expect(getDaySlots(c, auto, DAY)).toHaveLength(0);
  });

  it('enforces location capacity', () => {
    const c = ctx({
      locations: [{ id: 'city', capacity: 1 }],
      reservations: [{ id: 'b1', vehicleId: 'v1', instructorId: 'i1', locationId: 'city', studentId: null, start: at('10:00'), end: at('11:00'), blockEnd: at('11:10') }],
    });
    expect(findOptions(c, auto, at('10:00'))).toHaveLength(0);
  });

  it('requires the instructor schedule to cover the lesson', () => {
    const c = ctx();
    c.schedules.instructor = { i1: [{ weekday: 1, start: '09:00', end: '12:00' }], i2: [] };
    expect(findOptions(c, auto, at('11:30'))).toHaveLength(0);
    expect(findOptions(c, auto, at('11:00'))).toHaveLength(1);
  });

  it('applies lead time, same-day and advance limits', () => {
    const now = at('10:00');
    const c = ctx({ now });
    c.rules = { ...c.rules, minLeadMinutes: 120, sameDayBooking: true, sameDayCutoff: '18:00', maxAdvanceDays: 30 };
    expect(findOptions(c, auto, at('11:30'))).toHaveLength(0);
    expect(findOptions(c, auto, at('12:00')).length).toBeGreaterThan(0);
    c.rules = { ...c.rules, sameDayBooking: false };
    expect(findOptions(c, auto, at('15:00'))).toHaveLength(0);
    expect(findOptions(c, auto, at('15:00', addDays(DAY, 31)))).toHaveLength(0);
    // staff bookings ignore the booking window
    expect(findOptions(c, { ...auto, ignoreBookingWindow: true }, at('11:30')).length).toBeGreaterThan(0);
  });

  it('honours a specific vehicle choice', () => {
    const options = findOptions(ctx(), { ...auto, vehicleId: 'v3' }, at('10:00'));
    expect(options.every((o) => o.vehicleId === 'v3')).toBe(true);
  });

  it('balances load between identical vehicles', () => {
    const c = ctx({
      reservations: [{ id: 'b1', vehicleId: 'v2', instructorId: 'i2', locationId: 'city', studentId: null, start: at('09:00'), end: at('10:00'), blockEnd: at('10:10') }],
    });
    const options = findOptions(c, auto, at('14:00'));
    expect(allocate(c, options, at('14:00'))?.vehicleId).toBe('v3');
  });

  it('prefers the priority order when configured', () => {
    const c = ctx();
    c.rules = { ...c.rules, vehicleAllocation: 'priority', instructorAllocation: 'priority' };
    const options = findOptions(c, auto, at('14:00'));
    expect(allocate(c, options, at('14:00'))?.vehicleId).toBe('v2');
  });

  it('keeps instructor continuity for returning students', () => {
    const c = ctx();
    const options = findOptions(c, auto, at('14:00'));
    expect(allocate(c, options, at('14:00'), { lastInstructorId: 'i2' })?.instructorId).toBe('i2');
  });

  it('suggests alternatives and a compatible vehicle when the preferred one is busy', () => {
    const c = ctx({
      reservations: [{ id: 'b1', vehicleId: 'v3', instructorId: 'i2', locationId: 'city', studentId: null, start: at('10:00'), end: at('11:00'), blockEnd: at('11:10') }],
    });
    const alt = alternatives(c, { ...auto, vehicleId: 'v3' }, at('10:00'));
    expect(alt.sameTimeAnyResource?.options.some((o) => o.vehicleId === 'v2')).toBe(true);
    expect(alt.nearby.length).toBeGreaterThan(0);
    expect(alt.nearby.every((s) => s.start !== at('10:00'))).toBe(true);
  });

  it('finds the earliest available slot across days', () => {
    const c = ctx({ now: at('19:30') });
    const slot = earliestSlot(c, auto, DAY, 7);
    expect(slot).not.toBeNull();
    expect(toLocalDate(slot!.start)).toBe(addDays(DAY, 1));
  });

  it('never offers manual lessons in automatic cars', () => {
    const options = findOptions(ctx(), { transmission: 'manual', durationMinutes: 60 }, at('10:00'));
    expect(options.every((o) => o.vehicleId === 'v1')).toBe(true);
  });
});
