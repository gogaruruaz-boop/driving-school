'use client';

import { useSyncExternalStore } from 'react';
import Script from 'next/script';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { getConsent, setConsent } from '@/lib/analytics-client';

function subscribeConsent(onChange: () => void) {
  window.addEventListener('ds-consent', onChange);
  return () => window.removeEventListener('ds-consent', onChange);
}

/** Cookie consent: analytics integrations load only after explicit consent. */
export function ConsentBanner({ gaId, pixelId }: { gaId: string; pixelId: string }) {
  const t = useTranslations('consent');
  // The choice lives in a cookie; `undefined` on the server so nothing is rendered before hydration.
  const consent = useSyncExternalStore(subscribeConsent, getConsent, () => undefined);

  return (
    <>
      {consent === 'analytics' && gaId && /^G-[A-Z0-9]+$/.test(gaId) && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true});`}</Script>
        </>
      )}
      {consent === 'analytics' && pixelId && /^\d+$/.test(pixelId) && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`}</Script>
      )}
      {consent === null && (
        <div role="dialog" aria-live="polite" aria-label={t('title')} className="fixed inset-x-3 bottom-[88px] z-40 mx-auto max-w-xl rounded-lg border border-border bg-background p-4 shadow-lg md:right-auto md:bottom-4 md:left-4 md:mx-0 md:max-w-sm">
          <p className="text-sm font-medium">{t('title')}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {t('text')}{' '}
            <Link href="/privacy" className="underline">
              {t('policy')}
            </Link>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setConsent('analytics')}>
              {t('accept')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConsent('necessary')}>
              {t('necessaryOnly')}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
