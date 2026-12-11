import { describe, expect, it } from 'vitest';
import { analyticsPath } from '@/lib/analytics-events';
import { analyticsBodySchema } from '@/lib/analytics-schema';

describe('analytics paths', () => {
  it.each(['/ka/manage/test-management-token', '/ka/review/test-review-token', '/ru/reset-password/test-reset-token'])('redacts the token in %s before storage', (path) => {
    const parsed = analyticsBodySchema.parse({ event: 'page_view', path });
    expect(parsed.path).toMatch(/\/:redacted$/);
    expect(parsed.path).not.toContain('test-');
  });

  it('keeps ordinary funnel paths while removing queries and fragments', () => {
    expect(analyticsPath('/ka/booking?token=private#step')).toBe('/ka/booking');
    expect(analyticsPath('/ka/contacts')).toBe('/ka/contacts');
  });

  it.each([1, 2, 3, 4])('accepts a combined request with %s routes without discarding its choice', (routeCount) => {
    const result = analyticsBodySchema.parse({ event: 'chooser_contact', properties: { channel: 'whatsapp', transmission: 'manual', practice: 'both', routeCount } });
    expect(result.properties).toMatchObject({ practice: 'both', routeCount });
    expect(analyticsBodySchema.safeParse({ event: 'chooser_select', properties: { field: 'routeCount', value: String(routeCount) } }).success).toBe(true);
  });

  it('rejects a route count outside the offered range', () => {
    expect(analyticsBodySchema.safeParse({ event: 'chooser_contact', properties: { channel: 'whatsapp', practice: 'city', routeCount: 5 } }).success).toBe(false);
  });
});
