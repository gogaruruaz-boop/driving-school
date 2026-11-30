import { localeNames, type Locale } from './locales';

/** Money is stored as integer tetri (1 GEL = 100 tetri). */
export function formatMoney(tetri: number, locale: Locale = 'ka', opts: { compact?: boolean } = {}) {
  const gel = tetri / 100;
  const hasFraction = tetri % 100 !== 0;
  const n = new Intl.NumberFormat(localeNames[locale].bcp47, {
    minimumFractionDigits: hasFraction && !opts.compact ? 2 : 0,
    maximumFractionDigits: opts.compact ? 0 : 2,
  }).format(gel);
  return `${n} ₾`;
}

export function gelToTetri(gel: number | string): number {
  const value = typeof gel === 'string' ? Number(gel.replace(',', '.')) : gel;
  if (!Number.isFinite(value)) return NaN;
  return Math.round(value * 100);
}

export function tetriToGel(tetri: number): string {
  return (tetri / 100).toFixed(2);
}
