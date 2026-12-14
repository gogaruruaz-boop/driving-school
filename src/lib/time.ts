import { TZDate } from '@date-fns/tz';
import { localeNames, type Locale } from './locales';

export const APP_TIME_ZONE = 'Asia/Tbilisi';

/** YYYY-MM-DD for the given instant in the business time zone. */
export function toLocalDate(instant: Date | number): string {
  const d = new TZDate(typeof instant === 'number' ? instant : instant.getTime(), APP_TIME_ZONE);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** HH:mm for the given instant in the business time zone. */
export function toLocalTime(instant: Date | number): string {
  const d = new TZDate(typeof instant === 'number' ? instant : instant.getTime(), APP_TIME_ZONE);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ISO weekday (1 = Monday ... 7 = Sunday) of a YYYY-MM-DD local date. */
export function isoWeekday(localDate: string): number {
  const [y, m, d] = localDate.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

/** Converts a local business date + HH:mm(:ss) to a UTC instant (ms). */
export function localToUtc(localDate: string, time: string): number {
  const [y, m, d] = localDate.split('-').map(Number);
  const [hh, mm, ss] = time.split(':').map(Number);
  return new TZDate(y, m - 1, d, hh, mm, ss || 0, APP_TIME_ZONE).getTime();
}

export function addDays(localDate: string, days: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function startOfMonth(localDate: string): string {
  return `${localDate.slice(0, 7)}-01`;
}

export function daysInMonth(localDate: string): number {
  const [y, m] = localDate.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Minutes since midnight for HH:mm(:ss). */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: Locale, opts: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(localeNames[locale].bcp47, { timeZone: APP_TIME_ZONE, ...opts });
    fmtCache.set(key, f);
  }
  return f;
}

export function formatDate(instant: Date | number | string, locale: Locale, style: 'short' | 'long' | 'medium' = 'medium') {
  const d = typeof instant === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(instant) ? localToUtc(instant, '12:00') : new Date(instant);
  const opts: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : style === 'short'
        ? { day: 'numeric', month: 'short' }
        : { day: 'numeric', month: 'long', year: 'numeric' };
  return fmt(locale, opts).format(d);
}

export function formatTime(instant: Date | number | string, locale: Locale) {
  return fmt(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(instant));
}

export function formatDateTime(instant: Date | number | string, locale: Locale) {
  return `${formatDate(instant, locale, 'medium')}, ${formatTime(instant, locale)}`;
}

export function formatWeekday(localDate: string, locale: Locale, style: 'short' | 'long' = 'short') {
  return fmt(locale, { weekday: style }).format(localToUtc(localDate, '12:00'));
}

export function formatMonth(localDate: string, locale: Locale) {
  return fmt(locale, { month: 'long', year: 'numeric' }).format(localToUtc(localDate, '12:00'));
}
