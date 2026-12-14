import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/analytics/route';
import { analyticsBodySchema } from '@/lib/analytics-schema';
import { contactChannel, contactPlacement, isPrimaryActivation } from '@/lib/analytics-events';
import { setAnalyticsEnabled, track } from '@/lib/analytics-client';

const mocks = vi.hoisted(() => ({
  sql: Object.assign(vi.fn(async () => []), { json: vi.fn((value: unknown) => value) }),
  rateLimit: vi.fn(async () => true),
}));
vi.mock('@/server/db', () => ({ sql: mocks.sql }));
vi.mock('@/server/rate-limit', () => ({ rateLimitByIp: mocks.rateLimit }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  setAnalyticsEnabled(false);
  vi.unstubAllGlobals();
});

function request(event: string, properties: Record<string, unknown>, consent = 'analytics') {
  return new NextRequest('https://school.test/api/analytics', {
    method: 'POST', headers: { 'Content-Type': 'application/json', cookie: `ds_consent=${consent}` },
    body: JSON.stringify({ event, properties, path: '/ka', locale: 'ka' }),
  });
}

describe('analytics ingestion regression', () => {
  it.each([
    ['chooser_select', { field: 'transmission', value: 'manual' }],
    ['chooser_select', { field: 'practice', value: 'city' }],
    ['chooser_select', { field: 'package', value: '00000000-0000-0000-0000-000000000001' }],
    ['chooser_contact', { channel: 'whatsapp', transmission: null, practice: null }],
    ['chooser_calendar', { transmission: 'automatic', practice: 'city' }],
    ['contact_click', { channel: 'phone', placement: 'footer' }],
  ])('persists %s instead of silently returning 204 without an insert', async (event, properties) => {
    const response = await POST(request(event, properties));
    expect(response.status).toBe(204);
    expect(mocks.sql).toHaveBeenCalledOnce();
    expect(mocks.sql.mock.calls[0]).toContain(event);
    expect(mocks.sql.json).toHaveBeenCalledWith(properties);
  });

  it('does not touch storage without analytics consent', async () => {
    await POST(request('contact_click', { channel: 'phone', placement: 'hero' }, 'necessary'));
    expect(mocks.sql).not.toHaveBeenCalled();
    expect(mocks.rateLimit).not.toHaveBeenCalled();
  });

  it('stores only contact enums, never the href, message or customer phone', async () => {
    await POST(request('contact_click', {
      channel: 'whatsapp', placement: 'chooser',
      href: 'https://wa.me/995000000000?text=private-message', message: 'private-message', phone: '+995000000000',
    }));
    expect(mocks.sql).toHaveBeenCalledOnce();
    expect(mocks.sql.json).toHaveBeenCalledWith({ channel: 'whatsapp', placement: 'chooser' });
  });

  it('rejects unknown names and invalid contact fields without writing', async () => {
    await POST(request('chooser_contcat', { channel: 'phone' }));
    await POST(request('contact_click', { channel: 'telegram', placement: 'hero' }));
    expect(mocks.sql).not.toHaveBeenCalled();
  });

  it.each([
    ['page_view', {}], ['booking_started', {}], ['booking_step', { step: 'time' }],
    ['hold_created', { count: 1 }], ['hold_failed', { count: 1 }],
    ['booking_confirmed', { lessons: 1, method: 'on_site' }], ['waitlist_joined', {}], ['search_submitted', {}],
  ])('retains the existing %s contract', (event, properties) => {
    expect(analyticsBodySchema.safeParse({ event, properties }).success).toBe(true);
  });
});

describe('contact classification', () => {
  it('recognizes only phone links and the exact WhatsApp host', () => {
    expect(contactChannel('https://wa.me/995000000000?text=private')).toBe('whatsapp');
    expect(contactChannel('tel:+995000000000')).toBe('phone');
    for (const href of ['https://wa.me.example.test/995000000000', 'https://example.test/?wa.me', 'mailto:wa.me@example.test', '/booking']) {
      expect(contactChannel(href)).toBeNull();
    }
  });

  it.each([
    ['.contact-fab', '/ka', 'floating'], ['.lesson-chooser, #choose', '/ka', 'chooser'],
    ['footer', '/ka/contacts', 'footer'], ['#start, .home-intro', '/ka', 'hero'],
    ['#contact', '/ka', 'contacts'], ['', '/ka/contacts', 'contacts'], ['', '/ka/pricing', 'other'],
  ])('classifies %s on %s as %s', (container, pathname, placement) => {
    const anchor = { closest: (selector: string) => selector === container ? {} : null } as Pick<Element, 'closest'>;
    expect(contactPlacement(anchor, pathname)).toBe(placement);
  });

  it('keeps keyboard activation and ignores cancelled, middle and modified clicks', () => {
    const click = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, detail: 0 };
    expect(isPrimaryActivation(click)).toBe(true);
    for (const modifier of ['defaultPrevented', 'metaKey', 'ctrlKey', 'shiftKey', 'altKey'] as const) {
      expect(isPrimaryActivation({ ...click, [modifier]: true })).toBe(false);
    }
    expect(isPrimaryActivation({ ...click, button: 1 })).toBe(false);
  });
});

describe('browser consent and settings gate', () => {
  function browser(consent: string) {
    const sendBeacon = vi.fn(() => true);
    const gtag = vi.fn();
    vi.stubGlobal('document', { cookie: consent ? `ds_consent=${consent}` : '', documentElement: { lang: 'ka' }, referrer: '' });
    vi.stubGlobal('window', { location: { pathname: '/ka' }, gtag });
    vi.stubGlobal('navigator', { sendBeacon });
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => key === 'ds_sid' ? 'test-session' : null });
    return { sendBeacon, gtag };
  }

  it.each(['', 'necessary'])('sends nothing with consent %s', (consent) => {
    const { sendBeacon, gtag } = browser(consent);
    setAnalyticsEnabled(true);
    track('contact_click', { channel: 'whatsapp', placement: 'hero' });
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
  });

  it('sends nothing when the site setting is disabled, including chooser events', () => {
    const { sendBeacon, gtag } = browser('analytics');
    setAnalyticsEnabled(false);
    track('chooser_contact', { channel: 'phone', transmission: null, practice: null });
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
  });

  it('sends a safe contact payload after consent and falls back when Beacon refuses to queue', async () => {
    const { sendBeacon } = browser('analytics');
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    sendBeacon.mockReturnValue(false);
    setAnalyticsEnabled(true);
    track('contact_click', { channel: 'whatsapp', placement: 'floating' });
    expect(sendBeacon).toHaveBeenCalledOnce();
    const blob = (sendBeacon.mock.calls[0] as unknown as [string, Blob])[1];
    const payload = JSON.parse(await blob.text());
    expect(payload.properties).toEqual({ channel: 'whatsapp', placement: 'floating' });
    expect(fetchMock).toHaveBeenCalledWith('/api/analytics', expect.objectContaining({ keepalive: true }));
  });
});
