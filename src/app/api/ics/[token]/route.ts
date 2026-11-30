import { NextResponse, type NextRequest } from 'next/server';
import { bookingsForManageToken, buildIcs } from '@/server/booking/manage';
import { getSettings } from '@/server/settings';
import { t18n } from '@/lib/i18n-text';
import { isLocale } from '@/lib/locales';

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const locale = isLocale(req.nextUrl.searchParams.get('l')) ? (req.nextUrl.searchParams.get('l') as 'ka') : 'ka';
  const only = req.nextUrl.searchParams.get('b');
  const bookings = (await bookingsForManageToken(decodeURIComponent(token))).filter((b) => ['pending', 'confirmed'].includes(b.status) && (!only || b.id === only));
  if (!bookings.length) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const settings = await getSettings();
  const business = t18n(settings.brand.name, locale);
  const host = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').hostname;
  const ics = buildIcs(
    bookings.map((b) => ({
      uid: `${b.id}@${host}`,
      start: b.startsAt,
      end: b.endsAt,
      title: `${t18n(b.serviceName, locale)} — ${business}`,
      description: `${b.reference} · ${b.vehicleLabel} #${b.vehicleCode} · ${t18n(b.instructorName, locale)}`,
      location: t18n(b.locationAddress, locale) || t18n(b.locationName, locale),
    })),
    business,
  );
  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${bookings.length === 1 ? bookings[0].reference : 'lessons'}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
