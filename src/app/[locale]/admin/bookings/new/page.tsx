import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { PageHeader } from '@/components/admin/ui';
import { StaffBookingForm } from '@/components/admin/staff-booking-form';
import { requirePagePermission } from '@/server/auth/guards';
import { adminOptions } from '@/server/admin/options';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function NewBookingPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'bookings.manage');
  const sp = await searchParams;
  const t = await getTranslations('admin.newBooking');
  const opts = await adminOptions();
  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/bookings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {t('back')}
          </Link>
        }
        title={t('title')}
        description={t('description')}
      />
      <StaffBookingForm
        services={opts.services.map((s) => ({ id: s.id, label: t18n(s.name, locale), durations: s.durations }))}
        vehicles={opts.vehicles.filter((v) => v.is_active).map((v) => ({ id: v.id, label: v.label, transmission: v.transmission }))}
        instructors={opts.instructors.filter((i) => i.is_active).map((i) => ({ id: i.id, label: t18n(i.name, locale), transmissions: i.transmissions }))}
        initial={{ date: sp.date, time: sp.time, vehicleId: sp.vehicle, instructorId: sp.instructor, source: (['admin', 'walk_in', 'phone'].includes(sp.source ?? '') ? sp.source : undefined) as 'walk_in' | undefined }}
      />
    </>
  );
}
