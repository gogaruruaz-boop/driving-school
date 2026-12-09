import { getTranslations } from 'next-intl/server';
import { CalendarPlus, CircleCheck, Download, MapPin } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/booking/status-badge';
import { ManageBookingActions } from './manage-actions';
import { checkinQrSvg, googleCalendarUrl, type ManagedBooking } from '@/server/booking/manage';
import { getSettings } from '@/server/settings';
import { formatMoney } from '@/lib/money';
import { formatDate, formatTime, formatWeekday, toLocalDate } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export async function ManageView({ token, bookings, locale, justBooked }: { token: string; bookings: ManagedBooking[]; locale: Locale; justBooked?: boolean }) {
  const t = await getTranslations('manage');
  const tc = await getTranslations('common');
  const tt = await getTranslations('transmission');
  const settings = await getSettings();
  const business = t18n(settings.brand.name, locale);
  const first = bookings[0];
  const qr = await Promise.all(bookings.map((b) => (['pending', 'confirmed', 'in_progress'].includes(b.status) ? checkinQrSvg(b.reference, locale) : Promise.resolve(null))));
  const pendingPayment = bookings.some((b) => b.status === 'hold' && b.paymentMethod === 'online');

  return (
    <div className="container-page max-w-4xl py-10 sm:py-14">
      {justBooked && (
        <div className="mb-8 flex flex-col items-start gap-3">
          <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
            <CircleCheck className="size-6" />
          </span>
          <h1 className="text-[28px] font-semibold sm:text-[34px]">{pendingPayment ? t('awaitingPaymentTitle') : first.status === 'pending' ? t('pendingTitle') : t('confirmedTitle')}</h1>
          <p className="max-w-2xl text-[15px] text-muted-foreground">{t('confirmedText', { name: first.studentName?.split(' ')[0] ?? '' })}</p>
        </div>
      )}
      {!justBooked && (
        <div className="mb-8">
          <p className="eyebrow mb-3">{t('eyebrow')}</p>
          <h1 className="text-[28px] font-semibold sm:text-[34px]">{t('title')}</h1>
        </div>
      )}

      <Alert variant="info" className="mb-6">
        {t('linkNote')}
      </Alert>

      <ul className="grid gap-4">
        {bookings.map((b, i) => (
          <li key={b.id} className="overflow-hidden rounded-lg border border-border">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/60 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-medium">{b.reference}</span>
                <StatusBadge status={b.status} paymentStatus={b.paymentStatus} />
              </div>
              <span className="text-sm font-medium tabular">{formatMoney(b.totalTetri, locale)}</span>
            </div>
            <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-3">
                <p className="text-lg font-semibold">
                  {formatWeekday(toLocalDate(b.startsAt), locale, 'long')}, {formatDate(b.startsAt, locale, 'medium')} · {formatTime(b.startsAt, locale)}–{formatTime(b.endsAt, locale)}
                </p>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">{t('service')}</dt>
                    <dd>{t18n(b.serviceName, locale)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('vehicle')}</dt>
                    <dd>
                      {b.vehicleLabel} · #{b.vehicleCode} · {tt(b.transmission)}
                    </dd>
                  </div>
                  {settings.site.showInstructors && (
                    <div>
                      <dt className="text-muted-foreground">{t('instructor')}</dt>
                      <dd>{t18n(b.instructorName, locale)}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-muted-foreground">{t('location')}</dt>
                    <dd className="flex items-start gap-1">
                      {t18n(b.locationName, locale)}
                      {b.locationMapUrl && (
                        <a href={b.locationMapUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground" aria-label={t('openMap')}>
                          <MapPin className="size-4" />
                        </a>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('payment')}</dt>
                    <dd>
                      {b.paymentMethod ? t(`methods.${b.paymentMethod}`) : '—'}
                      {b.paidTetri > 0 && b.paidTetri < b.totalTetri && ` · ${t('paidPart', { amount: formatMoney(b.paidTetri, locale) })}`}
                    </dd>
                  </div>
                </dl>
                {['pending', 'confirmed'].includes(b.status) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button asChild variant="outline" size="sm">
                      <a
                        href={googleCalendarUrl({
                          start: b.startsAt,
                          end: b.endsAt,
                          title: `${t18n(b.serviceName, locale)} — ${business}`,
                          description: `${b.reference} · ${b.vehicleLabel} #${b.vehicleCode}`,
                          location: t18n(b.locationAddress, locale) || t18n(b.locationName, locale),
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <CalendarPlus />
                        {t('googleCalendar')}
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={`/api/ics/${encodeURIComponent(token)}?b=${b.id}&l=${locale}`} download>
                        <Download />
                        {t('appleCalendar')}
                      </a>
                    </Button>
                    <ManageBookingActions
                      token={token}
                      booking={{
                        id: b.id,
                        canCancel: b.canCancel,
                        lateCancel: b.lateCancel,
                        canReschedule: b.canReschedule,
                        serviceId: b.serviceId,
                        transmission: b.transmission,
                        durationMinutes: b.durationMinutes,
                        vehicleId: b.vehiclePreference === 'specific' ? b.vehicleId : null,
                        instructorId: b.instructorPreference === 'specific' ? b.instructorId : null,
                      }}
                    />
                  </div>
                )}
                {['pending', 'confirmed'].includes(b.status) && !b.canCancel && b.lateCancel && <p className="text-[13px] text-muted-foreground">{t('tooLateToCancel', { hours: settings.booking.cancellationNoticeHours })}</p>}
                {b.status === 'completed' && !b.hasReview && (
                  <Button asChild variant="outline" size="sm" className="w-fit">
                    <Link href={`/review/${encodeURIComponent(token)}?b=${b.id}`}>{t('leaveReview')}</Link>
                  </Button>
                )}
              </div>
              {qr[i] && (
                <figure className="grid justify-items-center gap-1.5 sm:w-36">
                  <div className="w-32 rounded-md border border-border bg-white p-2 [&_svg]:block [&_svg]:aspect-square [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr[i]! }} />
                  <figcaption className="text-center text-xs text-muted-foreground">{t('qrCaption')}</figcaption>
                </figure>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {!first.studentHasAccount && (
          <div className="rounded-lg border border-border p-5">
            <p className="font-semibold">{t('createAccountTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('createAccountText')}</p>
            <Button asChild size="sm" className="mt-4">
              <Link href={`/register?t=${encodeURIComponent(token)}`}>{t('createAccount')}</Link>
            </Button>
          </div>
        )}
        <div className="rounded-lg border border-border p-5">
          <p className="font-semibold">{t('bookMoreTitle')}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('bookMoreText')}</p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href={`/booking?service=${first.serviceId}&transmission=${first.transmission}&duration=${first.durationMinutes}${first.vehiclePreference === 'specific' ? `&vehicle=${first.vehicleId}` : ''}${first.instructorPreference === 'specific' ? `&instructor=${first.instructorId}` : ''}`}>
              {tc('bookLesson')}
            </Link>
          </Button>
        </div>
      </div>
      <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="outline">{tc('timezone')}</Badge>
        {t('timezoneNote')}
      </p>
    </div>
  );
}
