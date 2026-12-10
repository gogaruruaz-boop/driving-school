import { useTranslations } from 'next-intl';
import { ArrowUpRight, Check, Mail, MapPin, Navigation, Phone, Star, MessageCircle, Clock } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import { formatPhone } from '@/lib/phone';
import type { Locale } from '@/lib/locales';
import type { PublicInstructor, PublicService } from '@/server/catalog';
import type { BusinessSettings } from '@/lib/settings-schema';
import { durationLabel } from '@/lib/units';
import { instagramHandle, instagramProfileLink } from '@/lib/contact-links';
import { httpsUrl } from '@/lib/google-maps';
import { InstagramIcon, WhatsAppIcon } from './brand-icons';

const SERVICE_PATHS: Record<string, string> = { stage1: '/stage-1', stage2: '/stage-2' };
export const servicePath = (key: string) => SERVICE_PATHS[key] ?? '/pricing';

export function ServiceCard({ service, index, locale }: { service: PublicService; index: number; locale: Locale }) {
  const t = useTranslations('services');
  const tc = useTranslations('common');
  const minutes = service.durations.map((d) => d.minutes);
  return (
    <article className="group relative flex flex-col rounded-lg border border-border bg-background p-6 transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-md sm:p-7">
      <div className="flex items-start justify-between">
        <span className="text-sm font-medium tabular text-subtle-foreground">{String(index + 1).padStart(2, '0')}</span>
        <Badge variant="outline">{service.locationKind === 'closed_course' ? t('closedCourse') : t('city')}</Badge>
      </div>
      <h3 className="mt-8 text-xl font-semibold">
        <Link href={servicePath(service.key)} className="after:absolute after:inset-0">
          {t18n(service.name, locale)}
        </Link>
      </h3>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{t18n(service.shortDescription, locale)}</p>
      <div className="mt-8 flex items-end justify-between border-t border-border pt-5">
        <div>
          <p className="text-xs text-muted-foreground">{tc('from')}</p>
          <p className="text-lg font-semibold tabular">{service.fromPriceTetri !== null ? formatMoney(service.fromPriceTetri, locale) : '—'}</p>
          {minutes.length > 0 && <p className="text-xs text-muted-foreground tabular">{[...new Set(minutes)].map((m) => durationLabel(service.unit, m, tc as never)).join(' / ')}</p>}
        </div>
        <span className="grid size-9 place-items-center rounded-full border border-border transition-colors group-hover:border-foreground group-hover:bg-foreground group-hover:text-white">
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </article>
  );
}

export function PackageCard({
  pkg,
  locale,
  serviceName,
}: {
  pkg: { id: string; slug: string; name: I18nText; description: I18nText; lessons_count: number; duration_minutes: number; price_tetri: number; validity_days: number; single_price_tetri: number | null; is_demo: boolean; unit?: string };
  locale: Locale;
  serviceName?: string;
}) {
  const t = useTranslations('packages');
  const tc = useTranslations('common');
  const perLesson = Math.round(pkg.price_tetri / pkg.lessons_count);
  const regular = pkg.single_price_tetri ? pkg.single_price_tetri * pkg.lessons_count : null;
  const saving = regular && regular > pkg.price_tetri ? regular - pkg.price_tetri : 0;
  return (
    <article className="flex flex-col rounded-lg border border-border bg-background p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{serviceName}</p>
        {pkg.is_demo && <Badge variant="warning">{tc('demo')}</Badge>}
      </div>
      <h3 className="mt-2 text-lg font-semibold">{t18n(pkg.name, locale)}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t18n(pkg.description, locale)}</p>
      <div className="mt-6 flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular">{formatMoney(pkg.price_tetri, locale)}</span>
        {saving > 0 && <span className="text-sm text-muted-foreground line-through tabular">{formatMoney(regular!, locale)}</span>}
      </div>
      <ul className="mt-5 grid gap-2 text-sm">
        <li className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          {pkg.unit === 'route' ? tc('unit.routes', { count: pkg.lessons_count }) : t('lessons', { count: pkg.lessons_count, minutes: pkg.duration_minutes })}
        </li>
        <li className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          {t(pkg.unit === 'route' ? 'perRoute' : 'perLesson', { price: formatMoney(perLesson, locale) })}
        </li>
        {saving > 0 && (
          <li className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            {t('saving', { amount: formatMoney(saving, locale) })}
          </li>
        )}
      </ul>
      <Button asChild variant="outline" className="mt-6">
        <Link href={`/packages#${pkg.slug}`}>{t('choose')}</Link>
      </Button>
    </article>
  );
}

function initials(name: string) {
  // Georgian (Mkhedruli) has no letter case — never upper-case it (that would produce Mtavruli).
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => (/[\u10D0-\u10FF]/.test(p[0]) ? p[0] : p[0].toUpperCase()))
    .join('');
}

export function InstructorCard({ instructor, locale, vehicleLabels }: { instructor: PublicInstructor; locale: Locale; vehicleLabels: string[] }) {
  const t = useTranslations('instructors');
  const tt = useTranslations('transmission');
  const tc = useTranslations('common');
  const name = t18n(instructor.name, locale);
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-background">
      <div className={`relative bg-[linear-gradient(180deg,#f3f3f1,#e6e6e3)] ${instructor.photoUrl ? 'aspect-[4/3]' : 'aspect-[16/7]'}`}>
        {instructor.photoUrl ? (
          <img src={instructor.photoUrl} alt={name} className="absolute inset-0 size-full object-cover" loading="lazy" />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <span className="grid size-20 place-items-center rounded-full bg-background text-xl font-semibold text-muted-foreground shadow-sm">{initials(name)}</span>
          </div>
        )}
        {instructor.isDemo && (
          <Badge variant="warning" className="absolute top-3 left-3">
            {tc('demo')}
          </Badge>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="text-base font-semibold">{name}</h3>
        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{t18n(instructor.bio, locale)}</p>
        <dl className="mt-auto grid gap-1.5 border-t border-border pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{t('transmissions')}</dt>
            <dd className="text-right">{instructor.transmissions.map((x) => tt(x)).join(', ')}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{t('languages')}</dt>
            <dd className="text-right uppercase">{instructor.languages.join(' · ')}</dd>
          </div>
          {vehicleLabels.length > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('vehicles')}</dt>
              <dd className="text-right">{vehicleLabels.join(', ')}</dd>
            </div>
          )}
        </dl>
        <Button asChild variant="outline" size="sm" className="mt-1">
          <Link href={`/booking?instructor=${instructor.id}`}>{t('bookWith')}</Link>
        </Button>
      </div>
    </article>
  );
}

export function FaqList({ items, locale }: { items: { id: string; question: I18nText; answer: I18nText }[]; locale: Locale }) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((f) => (
        <details key={f.id} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-[16px] font-medium">
            {t18n(f.question, locale)}
            <span aria-hidden className="mt-1 grid size-6 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-transform group-open:rotate-45">
              <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.5">
                <path d="M6 1v10M1 6h10" />
              </svg>
            </span>
          </summary>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">{t18n(f.answer, locale)}</p>
        </details>
      ))}
    </div>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex gap-0.5 ${className ?? ''}`} aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={`size-4 ${i <= Math.round(value) ? 'fill-foreground text-foreground' : 'text-border-strong'}`} />
      ))}
    </span>
  );
}

export function ReviewsBlock({
  data,
  locale,
}: {
  data: { reviews: { id: string; display_name: string; comment: string | null; rating_overall: number; published_at: Date; service_name: I18nText }[]; count: number; average: number | null };
  locale: Locale;
}) {
  const t = useTranslations('reviews');
  if (!data.count) {
    return <EmptyState title={t('emptyTitle')} description={t('emptyText')} icon={<MessageCircle />} />;
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      <div>
        <p className="text-5xl font-semibold tabular">{data.average?.toFixed(1)}</p>
        <Stars value={data.average ?? 0} className="mt-2" />
        <p className="mt-2 text-sm text-muted-foreground">{t('basedOn', { count: data.count })}</p>
        <p className="mt-4 text-xs text-muted-foreground">{t('verifiedNote')}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {data.reviews.map((r) => (
          <figure key={r.id} className="rounded-lg border border-border bg-background p-5">
            <Stars value={r.rating_overall} />
            {r.comment && <blockquote className="mt-3 text-[15px] leading-relaxed">{r.comment}</blockquote>}
            <figcaption className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>
                {r.display_name} · {t18n(r.service_name, locale)}
              </span>
              <span className="text-xs">{formatDate(r.published_at, locale, 'short')}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export function LocationsList({
  locations,
  locale,
}: {
  locations: { id: string; name: I18nText; address: I18nText; description: I18nText; kind: string; map_url: string | null; is_demo: boolean }[];
  locale: Locale;
}) {
  const t = useTranslations('locations');
  const tc = useTranslations('common');
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {locations.map((l) => (
        <article key={l.id} className="flex gap-4 rounded-lg border border-border bg-background p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface">
            <MapPin className="size-5" aria-hidden />
          </span>
          <div className="grid gap-1.5">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">{t18n(l.name, locale)}</h3>
              {l.is_demo && <Badge variant="warning">{tc('demo')}</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{l.kind === 'closed_course' ? t('closedCourse') : l.kind === 'city' ? t('city') : t('office')}</p>
            {t18n(l.address, locale) && <p className="text-sm">{t18n(l.address, locale)}</p>}
            {t18n(l.description, locale) && <p className="text-sm leading-relaxed text-muted-foreground">{t18n(l.description, locale)}</p>}
            {l.map_url && (
              <a href={l.map_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex w-fit items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">
                {t('openMap')}
                <ArrowUpRight className="size-3.5" />
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

export function ContactBlock({ settings, locale }: { settings: BusinessSettings; locale: Locale }) {
  const t = useTranslations('contacts');
  const c = settings.contact;
  const items = [
    c.phone && { icon: Phone, label: t('phone'), value: formatPhone(c.phone), href: `tel:${c.phone.replace(/\s/g, '')}` },
    c.whatsapp && { icon: WhatsAppIcon, label: 'WhatsApp', value: formatPhone(c.whatsapp), href: `https://wa.me/${c.whatsapp.replace(/\D/g, '')}` },
    settings.social.instagram && { icon: InstagramIcon, label: t('instagram'), value: instagramHandle(settings.social.instagram) ?? settings.social.instagram, href: instagramProfileLink(settings.social.instagram) },
    c.email && { icon: Mail, label: t('email'), value: c.email, href: `mailto:${c.email}` },
    t18n(c.address, locale) && { icon: MapPin, label: t('address'), value: t18n(c.address, locale), href: c.mapUrl || null },
    t18n(c.workingHours, locale) && { icon: Clock, label: t('hours'), value: t18n(c.workingHours, locale), href: null },
  ].filter(Boolean) as { icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>; label: string; value: string; href: string | null }[];
  if (!items.length) {
    return <EmptyState title={t('notConfiguredTitle')} description={t('notConfiguredText')} />;
  }
  return (
    <dl className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label} className="relative bg-background p-5 pl-14 sm:odd:last:col-span-2">
          <dt className="text-sm text-muted-foreground">
            <i.icon className="absolute top-[1.375rem] left-5 size-5 text-muted-foreground" aria-hidden />
            {i.label}
          </dt>
          <dd className="mt-0.5 font-medium whitespace-pre-line">
            {i.href ? (
              <a href={i.href} className="hover:underline" target={i.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">
                {i.value}
              </a>
            ) : (
              i.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Links to the school's Google Business Profile: open it on Google Maps and leave a Google review. */
export function GoogleProfileLinks({ settings }: { settings: BusinessSettings }) {
  const t = useTranslations('contacts');
  const maps = httpsUrl(settings.contact.mapUrl);
  const review = httpsUrl(settings.contact.googleReviewUrl);
  if (!maps && !review) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {maps && (
        <Button asChild variant="outline">
          <a href={maps} target="_blank" rel="noopener noreferrer">
            <Navigation aria-hidden />
            {t('openInMaps')}
          </a>
        </Button>
      )}
      {review && (
        <Button asChild variant="outline">
          <a href={review} target="_blank" rel="noopener noreferrer">
            <Star aria-hidden />
            {t('leaveReview')}
          </a>
        </Button>
      )}
    </div>
  );
}

export function HowItWorks() {
  const t = useTranslations('how');
  const steps = ['1', '2', '3', '4'] as const;
  return (
    <ol className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s) => (
        <li key={s} className="bg-background p-6">
          <span className="text-sm font-medium tabular text-subtle-foreground">0{s}</span>
          <h3 className="mt-6 font-semibold">{t(`step${s}.title`)}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`step${s}.text`)}</p>
        </li>
      ))}
    </ol>
  );
}
