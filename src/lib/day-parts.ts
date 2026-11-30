export const DAY_PARTS = {
  morning: [0, 12 * 60],
  afternoon: [12 * 60, 16 * 60],
  evening: [16 * 60, 24 * 60],
} as const;

export type DayPart = keyof typeof DAY_PARTS | 'any';

export function inDayPart(localTime: string, part: DayPart | null | undefined): boolean {
  if (!part || part === 'any') return true;
  const [h, m] = localTime.split(':').map(Number);
  const mins = h * 60 + m;
  const [from, to] = DAY_PARTS[part];
  return mins >= from && mins < to;
}
