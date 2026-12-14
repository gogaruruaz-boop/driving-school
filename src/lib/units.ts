export type BillingUnit = 'lesson' | 'hour' | 'route';

type Translate = (key: string, values?: Record<string, number>) => string;

/** Label of one priced item: "1 route" for city lessons, hours for the training ground, minutes otherwise. */
export function durationLabel(unit: BillingUnit, minutes: number, tc: Translate): string {
  if (unit === 'route') return tc('unit.route');
  if (unit === 'hour' && minutes % 60 === 0) return tc('unit.hours', { count: minutes / 60 });
  return `${minutes} ${tc('min')}`;
}
