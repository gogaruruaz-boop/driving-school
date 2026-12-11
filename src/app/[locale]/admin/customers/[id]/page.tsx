import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader, Panel, StatCard, KeyValue } from '@/components/admin/ui';
import { StatusBadge } from '@/components/booking/status-badge';
import { CustomerEditor, DuplicateMerge, NotesPanel, PrivacyActions, TagEditor } from '@/components/admin/customer-ui';
import { SellPackage } from '@/components/admin/sell-package';
import { requirePagePermission } from '@/server/auth/guards';
import { customerProfile } from '@/server/crm';
import { findDuplicateCandidates } from '@/server/students';
import { listBookings } from '@/server/admin/bookings';
import { sql } from '@/server/db';
import { formatMoney } from '@/lib/money';
import { formatDate, formatDateTime, formatTime } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function CustomerPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'customers.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await customerProfile(id);
  if (!data) notFound();
  const t = await getTranslations('admin.customer');
  const [bookings, duplicates, packages, deletionRequests] = await Promise.all([
    listBookings({ studentId: id, limit: 100, order: 'desc' }),
    findDuplicateCandidates(sql, id),
    sql<{ id: string; name: I18nText; price_tetri: number }[]>`select id, name, price_tetri from lesson_packages where is_active order by sort_order`,
    sql<{ requested_at: Date; note: string | null }[]>`select requested_at, note from data_requests where student_id = ${id} and kind = 'deletion' and status = 'requested' order by requested_at`,
  ]);
  const s = data.student;
  const finance = user.permissions.has('payments.view');
  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {t('back')}
          </Link>
        }
        title={s.full_name}
        description={`${t('since', { date: formatDate(s.created_at, locale) })}${s.profile_email ? ` · ${t('accountEmail', { email: s.profile_email })}` : ''}`}
        actions={
          user.permissions.has('bookings.manage') && (
            <Button asChild size="sm" variant="brand">
              <Link href={`/admin/bookings/new?source=phone`}>{t('newBooking')}</Link>
            </Button>
          )
        }
      />
      {deletionRequests.length > 0 && (
        <Alert variant="warning" className="mb-6">
          {t('deletionRequest', { date: formatDate(deletionRequests[0].requested_at, locale) })}
          {deletionRequests[0].note ? ` — ${deletionRequests[0].note}` : ''}
        </Alert>
      )}
      {s.anonymized_at && <p className="mb-4 text-sm text-danger">{t('anonymized')}</p>}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label={t('completed')} value={data.stats.completed} />
        <StatCard label={t('upcoming')} value={data.stats.upcoming} />
        <StatCard label={t('cancelled')} value={data.stats.cancelled} hint={data.stats.late_cancelled ? t('late', { count: data.stats.late_cancelled }) : undefined} />
        <StatCard label={t('noShows')} value={data.stats.no_shows} tone={data.stats.no_shows ? 'warning' : 'default'} />
        {finance && <StatCard label={t('paid')} value={formatMoney(data.stats.paid, locale, { compact: true })} />}
        {finance && <StatCard label={t('outstanding')} value={formatMoney(data.stats.outstanding, locale, { compact: true })} tone={data.stats.outstanding ? 'warning' : 'default'} />}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid content-start gap-6">
          <Panel title={t('bookings')} bodyClassName="p-0">
            <ul className="divide-y divide-border">
              {bookings.rows.map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/bookings/${b.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface/60">
                    <span>
                      <span className="font-mono text-xs">{b.reference}</span> · {formatDate(b.starts_at, locale, 'short')} {formatTime(b.starts_at, locale)} · {t18n(b.service_name, locale)}
                      <span className="block text-xs text-muted-foreground">
                        {b.vehicle_label} · {t18n(b.instructor_name, locale)}
                      </span>
                    </span>
                    <StatusBadge status={b.status} paymentStatus={b.payment_status} />
                  </Link>
                </li>
              ))}
              {!bookings.rows.length && <li className="px-4 py-3 text-sm text-muted-foreground">{t('noBookings')}</li>}
            </ul>
          </Panel>
          <Panel title={t('feedback')}>
            {data.feedback.length ? (
              <ul className="grid gap-3 text-sm">
                {data.feedback.map((f) => (
                  <li key={f.id} className="rounded-md border border-border p-3">
                    <p className="text-xs text-muted-foreground">
                      {formatDate(f.created_at, locale)} · {t18n(f.instructor ?? {}, locale)} · {f.reference} {f.readiness && <Badge variant="outline">{t(`readiness.${f.readiness}`)}</Badge>}
                    </p>
                    {f.summary && <p className="mt-1">{f.summary}</p>}
                    {f.next_topics && <p className="mt-1 text-muted-foreground">{t('nextTopics')}: {f.next_topics}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noFeedback')}</p>
            )}
            {data.mock.length > 0 && (
              <ul className="mt-4 grid gap-1 border-t border-border pt-3 text-sm">
                {data.mock.map((m) => (
                  <li key={m.id}>
                    {t('mockExam')} · {formatDate(m.created_at, locale)} · <strong>{t(`mockOutcome.${m.outcome}`)}</strong> ({m.minor_count}/{m.major_count}/{m.critical_count})
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {finance && (
            <Panel title={t('payments')}>
              {data.payments.length ? (
                <ul className="grid gap-1.5 text-sm">
                  {data.payments.map((p) => (
                    <li key={p.id} className="flex justify-between gap-3">
                      <span>
                        <span className="font-mono text-xs">{p.reference}</span> · {t(`purpose.${p.purpose}`)} · {p.method} · {p.status}
                        {p.is_test && <span className="ml-1 text-xs text-warning">TEST</span>}
                      </span>
                      <span className="tabular">{formatMoney(p.amount_tetri - p.refunded_tetri, locale)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">—</p>
              )}
            </Panel>
          )}
          <Panel title={t('activity')}>
            <ul className="grid gap-1 text-sm">
              {data.activity.map((a, i) => (
                <li key={i} className="grid grid-cols-[150px_1fr] gap-3">
                  <span className="text-muted-foreground tabular">{formatDateTime(a.created_at, locale)}</span>
                  <span>
                    {a.reference} · {a.type}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className="grid content-start gap-6">
          <Panel title={t('details')}>
            <CustomerEditor student={s} canEdit={user.permissions.has('customers.manage') && !s.anonymized_at} />
            <div className="mt-4 border-t border-border pt-4">
              <KeyValue
                items={[
                  [t('referralCode'), s.referral_code],
                  [t('referredBy'), s.referred_by ?? '—'],
                  [t('loyaltyPoints'), String(s.loyalty_points)],
                  [t('source'), s.utm?.utm_source ?? s.source ?? '—'],
                  [t('language'), s.preferred_locale.toUpperCase()],
                ]}
              />
              {data.referrals.length > 0 && <p className="mt-3 text-xs text-muted-foreground">{t('referred', { names: data.referrals.map((r) => `${r.full_name} (${r.status})`).join(', ') })}</p>}
            </div>
          </Panel>
          <Panel title={t('packages')}>
            {data.packages.length ? (
              <ul className="mb-4 grid gap-1.5 text-sm">
                {data.packages.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span>{t18n(p.name, locale)}</span>
                    <span className="tabular">
                      {p.lessons_total - p.lessons_used}/{p.lessons_total} · {p.status}
                      {p.expires_at ? ` · ${formatDate(p.expires_at, locale, 'short')}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-muted-foreground">{t('noPackages')}</p>
            )}
            {user.permissions.has('payments.record') && !s.anonymized_at && <SellPackage packages={packages.map((p) => ({ id: p.id, label: `${t18n(p.name, locale)} · ${formatMoney(p.price_tetri, locale)}` }))} presetStudent={{ id, name: s.full_name }} />}
          </Panel>
          <Panel title={t('tags')}>
            <TagEditor studentId={id} tags={data.allTags} selected={data.tags} canEdit={user.permissions.has('customers.manage')} />
          </Panel>
          {user.permissions.has('customers.notes') && (
            <Panel title={t('notes')}>
              <NotesPanel studentId={id} notes={data.notes.map((n) => ({ ...n, created_at: n.created_at.toISOString() }))} canEdit />
            </Panel>
          )}
          {user.permissions.has('customers.manage') && (
            <Panel title={t('duplicates')}>
              <DuplicateMerge studentId={id} duplicates={duplicates} />
            </Panel>
          )}
          <Panel title={t('privacy')}>
            <p className="mb-3 text-sm text-muted-foreground">{t('privacyText')}</p>
            <PrivacyActions studentId={id} canExport={user.permissions.has('customers.export')} canDelete={user.permissions.has('customers.delete') && !s.anonymized_at} />
          </Panel>
        </div>
      </div>
    </>
  );
}
