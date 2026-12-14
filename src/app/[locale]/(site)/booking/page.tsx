import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BookingWizard } from '@/components/booking/booking-wizard';
import { getPublicInstructors, getPublicServices, getPublicVehicles } from '@/server/catalog';
import { stockPhotoFor } from '@/lib/stock-photos';
import { getSettings } from '@/server/settings';
import { optionalUser } from '@/server/auth/guards';
import { activeOnlineProvider } from '@/server/payments/providers';
import { sql } from '@/server/db';
import { pageMetadata } from '@/lib/seo';
import { t18n } from '@/lib/i18n-text';
import { isValidLocalDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';
import type { DayPart } from '@/lib/day-parts';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/booking', 'booking');
}

type SP = Record<string, string | undefined>;

export default async function BookingPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations('booking');
  const [settings, services, vehicles, instructors, user] = await Promise.all([getSettings(), getPublicServices(), getPublicVehicles(), getPublicInstructors(), optionalUser()]);

  let studentInfo: { phone: string; email: string | null; hasPackage: boolean; points: number } | null = null;
  if (user?.studentId) {
    const rows = await sql<{ phone: string; email: string | null; has_package: boolean; points: number }[]>`
      select s.phone, s.email,
        exists(select 1 from package_purchases pp where pp.student_id = s.id and pp.status = 'active' and (pp.expires_at is null or pp.expires_at > now()) and pp.lessons_used < pp.lessons_total) as has_package,
        coalesce((select sum(points) from loyalty_transactions lt where lt.student_id = s.id), 0)::int as points
      from students s where s.id = ${user.studentId}
    `;
    if (rows[0]) studentInfo = { phone: rows[0].phone, email: rows[0].email, hasPackage: rows[0].has_package, points: rows[0].points };
  }

  const provider = activeOnlineProvider(settings.payments.preferredProvider);
  const bookableVehicles = vehicles.filter((v) => v.bookable);
  const findService = (v?: string) => services.find((s) => s.id === v || s.key === v || s.slug === v)?.id;
  const findVehicle = (v?: string) => bookableVehicles.find((x) => x.id === v || x.slug === v || x.code === v)?.id;
  const findInstructor = (v?: string) => instructors.find((x) => x.id === v || x.slug === v)?.id;

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mb-8 max-w-2xl">
        <p className="eyebrow mb-3">{t('eyebrow')}</p>
        <h1 className="text-[28px] leading-tight font-semibold sm:text-[36px]">{t('title')}</h1>
        <p className="mt-3 text-[15px] text-muted-foreground">{t('intro')}</p>
      </div>
      <BookingWizard
        services={services.map((s) => ({
          id: s.id,
          key: s.key,
          name: t18n(s.name, locale),
          short: t18n(s.shortDescription, locale),
          isMock: s.isMockExam,
          unit: s.unit,
          durations: s.durations.map((d) => ({ minutes: d.minutes, priceTetri: d.priceTetri, transmission: d.transmission })),
        }))}
        vehicles={bookableVehicles.map((v) => ({
          id: v.id,
          code: v.code,
          label: `${v.brand} ${v.model}${v.year ? ` ${v.year}` : ''}`,
          transmission: v.transmission,
          serviceIds: v.serviceIds,
          renderShape: v.renderShape,
          colorHex: v.colorHex,
          photoUrl: v.photos[0]?.url ?? null,
          cutoutUrl: v.photos[0] ? null : (stockPhotoFor(v.brand, v.model)?.src ?? null),
        }))}
        instructors={(settings.site.showInstructors ? instructors : []).map((i) => ({ id: i.id, name: t18n(i.name, locale), transmissions: i.transmissions, serviceIds: i.serviceIds, vehicleIds: i.vehicleIds }))}
        config={{
          maxLessons: settings.booking.maxLessonsPerCheckout,
          recurringMaxWeeks: settings.booking.recurringMaxWeeks,
          enforceAssignments: settings.booking.enforceInstructorVehicleAssignment,
          showInstructors: settings.site.showInstructors,
          payments: {
            onSite: settings.payments.onSite,
            online: settings.payments.online && !!provider,
            onlineTestMode: !!provider?.isTest,
            giftCertificates: settings.payments.giftCertificates,
            packages: settings.payments.packages,
            deposit: settings.payments.depositEnabled,
            depositPercent: settings.payments.depositPercent,
          },
          waitlist: settings.booking.waitlistEnabled,
          loyalty: { enabled: settings.loyalty.enabled && !!user?.studentId, available: studentInfo?.points ?? 0, minRedeem: settings.loyalty.minRedeemPoints, pointValueTetri: settings.loyalty.pointValueTetri },
          referral: settings.referral.enabled,
          cancellationHours: settings.booking.cancellationNoticeHours,
        }}
        user={user ? { fullName: user.fullName, phone: studentInfo?.phone ?? user.phone ?? '', email: studentInfo?.email ?? user.email ?? '', hasPackage: !!studentInfo?.hasPackage } : null}
        initial={{
          transmission: sp.transmission === 'manual' || sp.transmission === 'automatic' ? sp.transmission : undefined,
          serviceId: findService(sp.service),
          vehicleId: findVehicle(sp.vehicle),
          instructorId: settings.site.showInstructors ? findInstructor(sp.instructor) : undefined,
          duration: sp.duration ? Number(sp.duration) || undefined : undefined,
          date: sp.date && isValidLocalDate(sp.date) ? sp.date : undefined,
          time: sp.time,
          part: (['morning', 'afternoon', 'evening'].includes(sp.part ?? '') ? sp.part : undefined) as DayPart | undefined,
          promo: sp.promo && /^[A-Za-z0-9_-]{2,40}$/.test(sp.promo) ? sp.promo.toUpperCase() : undefined,
        }}
      />
    </div>
  );
}
