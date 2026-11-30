import { getTranslations, setRequestLocale } from 'next-intl/server';
import { requireUser } from '@/server/auth/guards';
import { getSettings } from '@/server/settings';
import { env } from '@/server/env';
import { sql } from '@/server/db';
import { formatDate } from '@/lib/time';
import { formatMoney } from '@/lib/money';
import { GiftBalanceCheck } from '@/components/portal/gift-balance';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function RewardsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('account.rewards');
  const settings = await getSettings();
  const [student, history, referrals] = await Promise.all([
    sql<{ referral_code: string }[]>`select referral_code from students where id = ${user.studentId}`,
    sql<{ points: number; kind: string; created_at: Date }[]>`select points, kind, created_at from loyalty_transactions where student_id = ${user.studentId} order by created_at desc limit 50`,
    sql<{ full_name: string; status: string }[]>`select s.full_name, r.status from referrals r join students s on s.id = r.referred_student_id where r.referrer_student_id = ${user.studentId}`,
  ]);
  const total = history.reduce((s, h) => s + h.points, 0);
  const link = `${env.siteUrl}/${locale}/booking?ref=${student[0].referral_code}`;
  return (
    <div className="grid gap-6">
      <h1 className="text-xl font-semibold">{t('title')}</h1>
      <section className="rounded-lg border border-border bg-background p-5">
        <h2 className="font-semibold">{t('loyalty')}</h2>
        {settings.loyalty.enabled ? (
          <>
            <p className="mt-2 text-3xl font-semibold tabular">{total}</p>
            <p className="text-sm text-muted-foreground">{t('pointsValue', { value: formatMoney(total * settings.loyalty.pointValueTetri, locale), perLesson: settings.loyalty.pointsPerLesson })}</p>
            <ul className="mt-4 grid gap-1 text-sm">
              {history.map((h, i) => (
                <li key={i} className="flex justify-between">
                  <span>
                    {t(`kinds.${h.kind}`)} · {formatDate(h.created_at, locale, 'short')}
                  </span>
                  <span className={`tabular ${h.points < 0 ? 'text-danger' : 'text-success'}`}>{h.points > 0 ? `+${h.points}` : h.points}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t('loyaltyOff')}</p>
        )}
      </section>
      <section className="rounded-lg border border-border bg-background p-5">
        <h2 className="font-semibold">{t('referral')}</h2>
        <p className="mt-2 text-sm">
          {t('yourCode')}: <code className="rounded bg-surface px-1.5 py-0.5 font-mono">{student[0].referral_code}</code>
        </p>
        <p className="mt-1 text-sm break-all text-muted-foreground">{link}</p>
        {settings.referral.enabled ? <p className="mt-2 text-sm text-muted-foreground">{t('referralText', { points: settings.referral.referrerPoints })}</p> : <p className="mt-2 text-sm text-muted-foreground">{t('referralOff')}</p>}
        {referrals.length > 0 && (
          <ul className="mt-3 grid gap-1 text-sm">
            {referrals.map((r, i) => (
              <li key={i}>
                {r.full_name.split(' ')[0]} · {t(`refStatus.${r.status}`)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-lg border border-border bg-background p-5">
        <h2 className="font-semibold">{t('gift')}</h2>
        <GiftBalanceCheck />
      </section>
    </div>
  );
}
