'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { captureUtm, track } from '@/lib/analytics-client';

export function AnalyticsTracker({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  useEffect(() => {
    captureUtm();
  }, []);
  useEffect(() => {
    if (enabled) track('page_view');
  }, [pathname, enabled]);
  return null;
}
