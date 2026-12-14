import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Alert } from '@/components/ui/alert';
import { KeyValue, PageHeader, Panel } from '@/components/admin/ui';
import { StatusBadge } from '@/components/booking/status-badge';
import { BookingActions } from '@/components/admin/booking-actions';
import { buttonVariants } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/site/brand-icons';
import { requirePagePermission } from '@/server/auth/guards';
import { getBookingDetail } from '@/server/admin/bookings';
import { adminOptions } from '@/server/admin/options';
import { getSettings } from '@/server/settings';
import { whatsappLink } from '@/lib/contact-links';
import { formatMoney } from '@/lib/money';
import { formatDate, formatDateTime, formatTime } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import { t18n } from '@/lib/i18n-text';
import { isLocale, type Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function BookingDetailPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'bookings.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const detail = await getBookingDetail(id);
  if (!detail) notFound();
  const { booking: b, events, payments } = detail;
  const t = await getTranslations('admin.booking');
  const tt = await getTranslations('transmission');
  const tp = await getTranslations('status.payment');
  const opts = await adminOptions();
  const settings = await getSettings();

  // One-tap WhatsApp messages to the customer, written in the customer's language; staff check and send them.
  const customerLocale: Locale = isLocale(b.locale) ? b.locale : 'ka';
  const tw = await getTranslations({ locale: customerLocale, namespace: 'admin.booking.wa' });
  const firstName = (b.student_name ?? '').split(' ')[0];
  const business = t18n(settings.brand.name, customerLocale);
  const waBooking = b.student_phone
    ? whatsappLink(b.student_phone, tw('bookingText', { name: firstName, business, reference: b.reference, date: formatDate(b.starts_at, customerLocale, 'long'), time: formatTime(b.starts_at, customerLocale) }))
    : null;
  const lessonDone = b.status === 'completed' || (b.ends_at.getTime() < Date.now() && !['cancelled', 'no_show', 'hold', 'expired'].includes(b.status));
  const reviewUrl = /^https:\/\//.test(settings.contact.googleReviewUrl) ? settings.contact.googleReviewUrl : '';
  const waReview = b.student_phone && lessonDone && reviewUrl ? whatsappLink(b.student_phone, tw('reviewText', { name: firstName, business, url: reviewUrl })) : null;

  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/bookings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {t('back')}
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{b.reference}</span>
            <StatusBadge status={b.status} paymentStatus={b.payment_status} />
          </span>
        }
        description={`${formatDate(b.starts_at, locale, 'long')} · ${formatTime(b.starts_at, locale)}–${formatTime(b.ends_at, locale)}`}
      />
      {b.needs_attention && (
        <Alert variant="warning" className="mb-6" title={t('attention')}>
          <span className="inline-flex items-center gap-1.5">
            <TriangleAlert className="size-3.5" /> {t(`attentionReasons.${b.attention_reason ?? 'other'}`)}
          </span>
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-6">
          <Panel title={t('lesson')}>
            <KeyValue
              items={[
                [t('service'), t18n(b.service_name, locale)],
                [t('transmission'), tt(b.transmission as 'manual')],
                [t('duration'), `${b.duration_minutes} min`],
                [t('vehicle'), `${b.vehicle_label}${b.vehicle_preference === 'specific' ? ` · ${t('chosen')}` : ''}`],
                [t('instructor'), `${t18n(b.instructor_name, locale)}${b.instructor_preference === 'specific' ? ` · ${t('chosen')}` : ''}`],
                [t('location'), t18n(b.location_name, locale)],
                [t('source'), t(`sources.${b.source}`)],
                [t('created'), formatDateTime(b.created_at, locale)],
                ...(b.reschedule_count ? ([[t('rescheduled'), String(b.reschedule_count)]] as [string, string][]) : []),
                ...(b.checked_in_at ? ([[t('checkedIn'), formatDateTime(b.checked_in_at, locale)]] as [string, string][]) : []),
                ...(b.cancelled_at ? ([[t('cancelledAt'), `${formatDateTime(b.cancelled_at, locale)}${b.late_cancellation ? ` · ${t('late')}` : ''}`]] as [string, string][]) : []),
                ...(b.cancellation_reason ? ([[t('reason'), b.cancellation_reason]] as [string, string][]) : []),
              ]}
            />
            {b.customer_notes && (
              <p className="mt-4 rounded-md bg-surface p-3 text-sm">
                <span className="block text-xs text-muted-foreground">{t('customerNotes')}</span>
                {b.customer_notes}
              </p>
            )}
          </Panel>
          <Panel title={t('actions')}>
            <BookingActions
              booking={{ id: b.id, status: b.status, startsAt: b.starts_at.toISOString(), totalTetri: b.total_tetri, paidTetri: b.paid_tetri, internalNotes: b.internal_notes, vehicleId: b.vehicle_id, instructorId: b.instructor_id }}
              vehicles={opts.vehicles.map((v) => ({ id: v.id, label: v.label }))}
              instructors={opts.instructors.map((i) => ({ id: i.id, label: t18n(i.name, locale) }))}
              canManage={user.permissions.has('bookings.manage')}
              canPay={user.permissions.has('payments.record')}
              canRefund={user.permissions.has('payments.refund')}
              payments={payments.map((p) => ({ id: p.id, reference: p.reference, amountTetri: p.amount_tetri, refundedTetri: p.refunded_tetri, status: p.status }))}
            />
          </Panel>
          <Panel title={t('history')}>
            <ol className="grid gap-3 text-sm">
              {events.map((e) => (
                <li key={e.id} className="grid grid-cols-[140px_1fr] gap-3">
                  <span className="text-muted-foreground tabular">{formatDateTime(e.created_at, locale)}</span>
                  <span>
                    {t.has(`events.${e.type}`) ? t(`events.${e.type}`) : e.type}
                    {e.actor_name ? <span className="text-muted-foreground"> · {e.actor_name}</span> : e.actor_role ? <span className="text-muted-foreground"> · {e.actor_role}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="grid content-start gap-6">
          <Panel title={t('student')}>
            {b.student_id ? (
              <div className="grid gap-1 text-sm">
                <Link href={`/admin/customers/${b.student_id}`} className="font-medium hover:underline">
                  {b.student_name}
                </Link>
                <a href={`tel:${b.student_phone}`} className="tabular hover:underline">
                  {formatPhone(b.student_phone)}
                </a>
                {b.student_email && <span className="text-muted-foreground">{b.student_email}</span>}
                {(waBooking || waReview) && (
                  <div className="mt-3 grid gap-2 border-t border-border pt-3">
                    <div className="flex flex-wrap gap-2">
                      {waBooking && (
                        <a href={waBooking} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                          <WhatsAppIcon className="size-4" /> {t('wa.message')}
                        </a>
                      )}
                      {waReview && (
                        <a href={waReview} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                          <WhatsAppIcon className="size-4" /> {t('wa.askReview')}
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{t('wa.hint')}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </Panel>
          <Panel title={t('payment')}>
            <KeyValue
              items={[
                [t('price'), formatMoney(b.price_tetri, locale)],
                ...(b.discount_tetri ? ([[t('discount'), `−${formatMoney(b.discount_tetri, locale)}`]] as [string, string][]) : []),
                [t('total'), formatMoney(b.total_tetri, locale)],
                [t('paid'), formatMoney(b.paid_tetri, locale)],
                ...(b.refunded_tetri ? ([[t('refunded'), formatMoney(b.refunded_tetri, locale)]] as [string, string][]) : []),
                [t('paymentStatus'), tp(b.payment_status as 'paid')],
                [t('paymentMethod'), b.payment_method ? t(`intended.${b.payment_method}`) : '—'],
              ]}
            />
            {payments.length > 0 && (
              <ul className="mt-4 grid gap-2 border-t border-border pt-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span>
                      <span className="font-mono text-xs">{p.reference}</span> · {t(`methods.${p.method}`)} · {p.status}
                      {p.is_test && <span className="ml-1 text-xs text-warning">TEST</span>}
                    </span>
                    <span className="tabular">{formatMoney(p.allocated, locale)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {b.utm && Object.keys(b.utm).length > 0 && (
            <Panel title={t('attribution')}>
              <KeyValue items={Object.entries(b.utm).map(([k, v]) => [k, v])} />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
