import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/booking/status-badge';
import { KeyValue } from '@/components/admin/ui';
import { CheckinButton } from '@/components/instructor/scanner';
import { requirePagePermission } from '@/server/auth/guards';
import { resolveCheckin } from '@/server/checkin';
import { t18n } from '@/lib/i18n-text';
import { formatDate, formatTime, formatDateTime } from '@/lib/time';
import { pick } from '@/lib/pick';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function CheckinPage({ params }: { params: Promise<{ locale: Locale; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  // QR codes carry no personal data and grant nothing by themselves: a signed-in staff member is required.
  const user = await requirePagePermission(locale, ['checkin.perform', 'bookings.manage'], `/${locale}/checkin/${token}`);
  const t = await getTranslations('instructorPortal.checkin');
  const b = await resolveCheckin(token, user);
  const back = user.permissions.has('instructor.portal') ? '/instructor' : '/admin/bookings';
  const startsSoon = b ? b.starts_at.getTime() - Date.now() < 12 * 3_600_000 : false;
  const messages = await getMessages();
  return (
    <NextIntlClientProvider messages={pick(messages, ['instructorPortal', 'common', 'errors', 'status'])}>
      <main id="main" className="container-page grid max-w-lg gap-5 py-10">
        <Link href={back} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {t('back')}
        </Link>
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        {!b ? (
          <Alert variant="danger">{t('invalid')}</Alert>
        ) : (
          <div className="grid gap-4 rounded-lg border border-border bg-background p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-sm">{b.reference}</span>
              <StatusBadge status={b.status} />
            </div>
            <KeyValue
              items={[
                [t('student'), b.student_name ?? '—'],
                [t('when'), `${formatDate(b.starts_at, locale, 'long')} · ${formatTime(b.starts_at, locale)}–${formatTime(b.ends_at, locale)}`],
                [t('service'), t18n(b.service, locale)],
                [t('vehicle'), b.vehicle],
                [t('instructor'), t18n(b.instructor, locale)],
                [t('location'), t18n(b.location, locale)],
              ]}
            />
            {b.checked_in_at ? (
              <Alert variant="success">{t('already', { time: formatDateTime(b.checked_in_at, locale) })}</Alert>
            ) : !['pending', 'confirmed', 'in_progress'].includes(b.status) ? (
              <Alert variant="warning">{t('notActive')}</Alert>
            ) : !startsSoon ? (
              <Alert variant="info">{t('tooEarly')}</Alert>
            ) : (
              <CheckinButton token={token} />
            )}
          </div>
        )}
      </main>
    </NextIntlClientProvider>
  );
}
