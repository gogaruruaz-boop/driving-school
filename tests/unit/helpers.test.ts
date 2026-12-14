import { describe, expect, it } from 'vitest';
import { normalizePhone, formatPhone, maskPhone } from '@/lib/phone';
import { formatMoney, gelToTetri } from '@/lib/money';
import { addDays, isoWeekday, localToUtc, toLocalDate, toLocalTime, isValidLocalDate } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import { base32Encode, base32Decode, totpCode, verifyTotp, generateTotpSecret } from '@/server/auth/totp';
import { hashPassword, verifyPassword, isStrongPassword } from '@/server/auth/password';
import { renderTemplate } from '@/server/notifications/templates';
import { parseSettings } from '@/lib/settings-schema';

describe('phone', () => {
  it('normalizes Georgian numbers', () => {
    expect(normalizePhone('555 12 34 56')).toBe('+995555123456');
    expect(normalizePhone('0555123456')).toBe('+995555123456');
    expect(normalizePhone('+995 555-12-34-56')).toBe('+995555123456');
    expect(normalizePhone('00995555123456')).toBe('+995555123456');
    expect(normalizePhone('12')).toBeNull();
    expect(normalizePhone('+99555512345')).toBeNull();
  });
  it('formats and masks', () => {
    expect(formatPhone('+995555123456')).toBe('+995 555 12 34 56');
    expect(maskPhone('+995555123456')).toBe('+995 555 ** ** 56');
  });
});

describe('money', () => {
  it('formats lari', () => {
    expect(formatMoney(5000, 'en')).toBe('50 ₾');
    expect(formatMoney(5050, 'en')).toBe('50.50 ₾');
    expect(gelToTetri('12,5')).toBe(1250);
  });
});

describe('time (Asia/Tbilisi, UTC+4)', () => {
  it('converts local times to UTC and back', () => {
    const t = localToUtc('2026-12-01', '10:30');
    expect(new Date(t).toISOString()).toBe('2026-12-01T06:30:00.000Z');
    expect(toLocalDate(t)).toBe('2026-12-01');
    expect(toLocalTime(t)).toBe('10:30');
    expect(toLocalDate(Date.parse('2026-12-01T21:00:00Z'))).toBe('2026-12-02');
  });
  it('computes ISO weekdays and dates', () => {
    expect(isoWeekday('2026-11-30')).toBe(1);
    expect(isoWeekday('2026-12-06')).toBe(7);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(isValidLocalDate('2026-02-30')).toBe(false);
  });
});

describe('i18n text', () => {
  it('falls back to Georgian', () => {
    expect(t18n({ ka: 'ქართ', en: '' }, 'en')).toBe('ქართ');
    expect(t18n({ ka: 'ქართ', ru: 'рус' }, 'ru')).toBe('рус');
  });
});

describe('TOTP', () => {
  it('round-trips base32', () => {
    const b = Buffer.from('hello world!');
    expect(base32Decode(base32Encode(b)).equals(b)).toBe(true);
  });
  it('matches RFC 6238 test vector', () => {
    const secret = base32Encode(Buffer.from('12345678901234567890'));
    expect(totpCode(secret, 59_000, 30, 8)).toBe('94287082');
  });
  it('verifies codes with drift tolerance', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    expect(verifyTotp(secret, totpCode(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now - 120_000), now)).toBe(false);
  });
});

describe('passwords', () => {
  it('hashes and verifies with scrypt', async () => {
    const h = await hashPassword('correct horse 1');
    expect(await verifyPassword('correct horse 1', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
    expect(isStrongPassword('short1')).toBe(false);
    expect(isStrongPassword('long enough 123')).toBe(true);
  });
});

describe('templates & settings', () => {
  it('renders placeholders', () => {
    expect(renderTemplate('Hi {{name}}, {{missing}}!', { name: 'Nino' })).toBe('Hi Nino, !');
  });
  it('falls back to defaults for invalid settings', () => {
    const s = parseSettings({ booking: { slotIntervalMinutes: 7 } });
    expect(s.booking.slotIntervalMinutes).toBe(30);
    expect(parseSettings(null).brand.accentColor).toMatch(/^#/);
  });
});
