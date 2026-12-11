'use client';

import type { AnalyticsEvent, AnalyticsProperties } from './analytics-events';
import { analyticsPath } from './analytics-events';

const CONSENT_COOKIE = 'ds_consent';
let analyticsEnabled = false;

/** Configured by the public tracker before child booking effects can emit events. */
export function setAnalyticsEnabled(enabled: boolean) {
  analyticsEnabled = enabled;
}

export function getConsent(): 'analytics' | 'necessary' | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(/(?:^|; )ds_consent=([^;]+)/);
  return m ? (m[1] as 'analytics' | 'necessary') : null;
}

export function setConsent(value: 'analytics' | 'necessary') {
  document.cookie = `${CONSENT_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
  window.dispatchEvent(new CustomEvent('ds-consent', { detail: value }));
}

/** First-touch campaign attribution kept for the browser session (sent only together with a booking). */
export function captureUtm() {
  try {
    const params = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref']) {
      const v = params.get(k);
      if (v) utm[k] = v.slice(0, 100);
    }
    if (Object.keys(utm).length && !sessionStorage.getItem('ds_utm')) sessionStorage.setItem('ds_utm', JSON.stringify(utm));
  } catch {
    // storage unavailable
  }
}

export function readUtm(): Record<string, string> | null {
  try {
    const raw = sessionStorage.getItem('ds_utm');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function sessionId(): string {
  try {
    let id = sessionStorage.getItem('ds_sid');
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem('ds_sid', id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

/** Booking funnel / conversion events. Sent only with analytics consent. */
export function track(event: AnalyticsEvent, properties: AnalyticsProperties = {}) {
  if (!analyticsEnabled || getConsent() !== 'analytics') return;
  const body = JSON.stringify({
    event,
    properties,
    path: analyticsPath(window.location.pathname),
    locale: document.documentElement.lang,
    session: sessionId(),
    utm: readUtm(),
    referrer: document.referrer ? new URL(document.referrer).hostname : null,
  });
  const queued = navigator.sendBeacon?.('/api/analytics', new Blob([body], { type: 'application/json' }));
  if (!queued) void fetch('/api/analytics', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => undefined);
  const w = window as unknown as { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };
  w.gtag?.('event', event, properties);
  if (event === 'booking_confirmed') w.fbq?.('track', 'Schedule');
}
