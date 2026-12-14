'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Google Maps embed that loads only after the visitor asks for it: the iframe sets Google cookies,
 * and the site loads third-party content only with consent. Labels come from the server page, so the
 * `contacts` messages need not be shipped to the browser.
 */
export function MapEmbed({ src, title, showLabel, note }: { src: string; title: string; showLabel: string; note: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-surface sm:aspect-[16/9]">
      {shown ? (
        <iframe
          src={src}
          title={title}
          className="absolute inset-0 size-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div className="grid justify-items-center gap-3">
            <MapPin className="size-7 text-muted-foreground" aria-hidden />
            <Button type="button" variant="outline" onClick={() => setShown(true)}>
              {showLabel}
            </Button>
            <p className="max-w-xs text-sm text-muted-foreground">{note}</p>
          </div>
        </div>
      )}
    </div>
  );
}
