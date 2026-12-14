import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money';
import type { Locale } from '@/lib/locales';

/** Sticky mobile booking button (hidden on desktop). */
export async function StickyBookingCta({ locale, fromPriceTetri, href = '/#start' }: { locale: Locale; fromPriceTetri: number | null; href?: string }) {
  const t = await getTranslations({ locale, namespace: 'common' });
  return (
    <div data-sticky-cta className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
      <div className="flex items-center gap-3">
        {fromPriceTetri !== null && (
          <div className="leading-tight">
            <p className="text-xs text-muted-foreground">{t('fromPrice')}</p>
            <p className="font-semibold tabular">{formatMoney(fromPriceTetri, locale)}</p>
          </div>
        )}
        <Button asChild variant="brand" size="lg" className="min-w-0 flex-1">
          <Link href={href}>
            <span className="min-[360px]:hidden">{t('book')}</span>
            <span className="hidden min-[360px]:inline">{t('bookLesson')}</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
