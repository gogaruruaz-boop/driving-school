import { notFound, redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { sql } from '@/server/db';
import { env } from '@/server/env';
import { applyPaymentStatus } from '@/server/payments/service';
import { verifyTestPaymentSignature } from '@/server/payments/providers';
import { bookingsManageTokenForPayment } from '@/server/payments/queries';
import { formatMoney } from '@/lib/money';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

/** Internal TEST-MODE checkout. Available only when the test provider is enabled; never moves money. */
export default async function TestPaymentPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ sig?: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { sig } = await searchParams;
  if (!env.testPaymentProviderEnabled || env.paymentsMode === 'live' || !sig || !verifyTestPaymentSignature(id, sig)) notFound();
  const t = await getTranslations('payment');
  const rows = await sql<{ id: string; reference: string; amount_tetri: number; status: string; provider: string }[]>`select id, reference, amount_tetri, status, provider from payments where id = ${id}`;
  const p = rows[0];
  if (!p || p.provider !== 'test') notFound();

  async function resolve(formData: FormData) {
    'use server';
    if (!env.testPaymentProviderEnabled || env.paymentsMode === 'live' || !verifyTestPaymentSignature(id, String(formData.get('sig')))) return;
    const outcome = formData.get('outcome') === 'success' ? 'succeeded' : 'failed';
    await applyPaymentStatus(id, outcome, { test: true });
    const token = await bookingsManageTokenForPayment(id);
    redirect(`/${locale}/booking/payment-return?payment=${id}${token ? `&t=${encodeURIComponent(token)}` : ''}${outcome === 'failed' ? '&failed=1' : ''}`);
  }

  return (
    <div className="container-page max-w-lg py-16">
      <div className="rounded-lg border-2 border-dashed border-warning/50 p-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-warning">
          <FlaskConical className="size-4" /> {t('testModeLabel')}
        </p>
        <h1 className="mt-3 text-2xl font-semibold">{t('testTitle')}</h1>
        <Alert variant="warning" className="mt-4">
          {t('testText')}
        </Alert>
        <dl className="mt-5 grid gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('reference')}</dt>
            <dd className="font-mono">{p.reference}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('amount')}</dt>
            <dd className="font-semibold tabular">{formatMoney(p.amount_tetri, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('status')}</dt>
            <dd>{p.status}</dd>
          </div>
        </dl>
        {p.status === 'pending' && (
          <form action={resolve} className="mt-6 grid grid-cols-2 gap-2">
            <input type="hidden" name="sig" value={sig} />
            <Button type="submit" name="outcome" value="success">
              {t('simulateSuccess')}
            </Button>
            <Button type="submit" name="outcome" value="fail" variant="outline">
              {t('simulateFailure')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
