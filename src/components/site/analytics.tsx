'use client';

import { useEffect, useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { captureUtm, setAnalyticsEnabled, track } from '@/lib/analytics-client';
import { contactChannel, contactPlacement, isPrimaryActivation } from '@/lib/analytics-events';

export function AnalyticsTracker({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  // All layout effects finish before booking_started/page_view passive effects run.
  useLayoutEffect(() => {
    setAnalyticsEnabled(enabled);
    return () => setAnalyticsEnabled(false);
  }, [enabled]);
  useEffect(() => {
    captureUtm();
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const pageView = () => track('page_view');
    pageView();
    // First-time visitors may grant consent after this page has already mounted.
    window.addEventListener('ds-consent', pageView);
    return () => window.removeEventListener('ds-consent', pageView);
  }, [pathname, enabled]);
  useEffect(() => {
    if (!enabled) return;
    const onClick = (event: MouseEvent) => {
      if (!isPrimaryActivation(event) || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href]');
      if (!anchor || anchor.hasAttribute('download') || anchor.getAttribute('aria-disabled') === 'true') return;
      const channel = contactChannel(anchor.href);
      if (!channel) return;
      track('contact_click', { channel, placement: contactPlacement(anchor, window.location.pathname) });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [enabled]);
  return null;
}
