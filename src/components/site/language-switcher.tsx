'use client';

import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { locales, localeNames, LOCALE_COOKIE, type Locale } from '@/lib/locales';
import { cn } from '@/lib/utils';
import { useTransition } from 'react';

/** Switches language while staying on the current page and remembers the choice. */
export function LanguageSwitcher({ className, variant = 'inline' }: { className?: string; variant?: 'inline' | 'list' }) {
  const current = useLocale() as Locale;
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const [pending, start] = useTransition();

  function switchTo(locale: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
    const qs = search.toString();
    start(() => router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { locale }));
  }

  if (variant === 'list') {
    return (
      <div className={cn('grid gap-1', className)}>
        {locales.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            onClick={() => switchTo(l)}
            aria-current={l === current ? 'true' : undefined}
            className={cn('flex items-center justify-between rounded-md px-3 py-2.5 text-left text-[15px] hover:bg-surface', l === current && 'bg-surface font-medium')}
          >
            {localeNames[l].native}
            <span className="text-xs text-muted-foreground">{localeNames[l].short}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn('inline-flex items-center rounded-md border border-border p-0.5', pending && 'opacity-60', className)} role="group" aria-label="Language">
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          title={localeNames[l].native}
          onClick={() => switchTo(l)}
          aria-current={l === current ? 'true' : undefined}
          className={cn(
            'h-7 rounded-sm px-2 text-xs font-medium tracking-wide transition-colors',
            l === current ? 'bg-graphite text-white' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {localeNames[l].short}
        </button>
      ))}
    </div>
  );
}
