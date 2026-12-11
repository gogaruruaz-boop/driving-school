import { describe, expect, it } from 'vitest';
import { isServedLocalePath, siteLocales } from '@/lib/locales';

describe('site languages', () => {
  it('serves the public site in Georgian only', () => {
    expect(siteLocales).toEqual(['ka']);
    expect(isServedLocalePath('/ka')).toBe(true);
    expect(isServedLocalePath('/ka/pricing')).toBe(true);
    expect(isServedLocalePath('/ru')).toBe(false);
    expect(isServedLocalePath('/en/pricing')).toBe(false);
    expect(isServedLocalePath('/ru/account')).toBe(false);
    expect(isServedLocalePath('/en/login')).toBe(false);
  });

  it('keeps every language in the staff areas', () => {
    expect(isServedLocalePath('/ru/admin')).toBe(true);
    expect(isServedLocalePath('/en/admin/settings')).toBe(true);
    expect(isServedLocalePath('/ru/instructor/schedule')).toBe(true);
    expect(isServedLocalePath('/ru/administrator')).toBe(false);
    expect(isServedLocalePath('/pricing')).toBe(false);
  });
});
