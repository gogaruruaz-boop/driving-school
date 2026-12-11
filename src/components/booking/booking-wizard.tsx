'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, LoaderCircle, Trash2, Clock, CircleAlert } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Textarea, Checkbox, Select } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { VehicleRender } from '@/components/site/vehicle-render';
import { AvailabilityCalendar, type SlotView } from './availability-calendar';
import { WaitlistDialog } from './waitlist-dialog';
import { holdSlotsAction, quoteAction, confirmBookingAction, releaseHoldAction } from '@/app/[locale]/(site)/booking/actions';
import { formatMoney } from '@/lib/money';
import { formatDate, formatTime, formatWeekday, toLocalDate } from '@/lib/time';
import { normalizePhone } from '@/lib/phone';
import { readUtm, track } from '@/lib/analytics-client';
import { cn } from '@/lib/utils';
import type { DayPart } from '@/lib/day-parts';
import type { Locale } from '@/lib/locales';
import { durationLabel, type BillingUnit } from '@/lib/units';

type Transmission = 'manual' | 'automatic';

export interface WizardService {
  id: string;
  key: string;
  name: string;
  short: string;
  isMock: boolean;
  unit: BillingUnit;
  durations: { minutes: number; priceTetri: number; transmission: Transmission | null }[];
}
export interface WizardVehicle {
  id: string;
  code: string;
  label: string;
  transmission: Transmission;
  serviceIds: string[];
  renderShape: 'sedan' | 'liftback' | 'hatchback';
  colorHex: string | null;
  photoUrl: string | null;
  /** Bundled cut-out photo (transparent background), used when no photo was uploaded. */
  cutoutUrl?: string | null;
}
export interface WizardInstructor {
  id: string;
  name: string;
  transmissions: Transmission[];
  serviceIds: string[];
  vehicleIds: string[];
}
export interface WizardConfig {
  maxLessons: number;
  recurringMaxWeeks: number;
  enforceAssignments: boolean;
  /** When false the school assigns instructors: no choice, no names. */
  showInstructors: boolean;
  payments: { onSite: boolean; online: boolean; onlineTestMode: boolean; giftCertificates: boolean; packages: boolean; deposit: boolean; depositPercent: number };
  waitlist: boolean;
  loyalty: { enabled: boolean; available: number; minRedeem: number; pointValueTetri: number };
  referral: boolean;
  cancellationHours: number;
}
export interface WizardUser {
  fullName: string;
  phone: string;
  email: string;
  hasPackage: boolean;
}

interface HeldItem {
  id: string;
  reference: string;
  start: string;
  end: string;
  durationMinutes: number;
  priceTetri: number;
  service: string;
  vehicle: string;
  instructor: string;
  location: string;
  holdExpiresAt: string | null;
}

interface Failure {
  start: string;
  sameTimeAnyResource: { start: string; end: string } | null;
  alternatives: { start: string; end: string }[];
}

type PriceLine = { kind: 'base' | 'promotion' | 'promo_code' | 'loyalty'; amount: number; name?: Record<string, string>; code?: string; points?: number };
interface QuoteView {
  items: { id: string; lines: PriceLine[]; total: number }[];
  subtotal: number;
  discount: number;
  total: number;
  promo: { code: string; ok: boolean; error?: string } | null;
  pointsRedeemed: number;
  depositTetri: number;
}

const STEPS = ['lesson', 'time', 'details', 'review'] as const;

export function BookingWizard({
  services,
  vehicles,
  instructors,
  config,
  user,
  initial,
}: {
  services: WizardService[];
  vehicles: WizardVehicle[];
  instructors: WizardInstructor[];
  config: WizardConfig;
  user: WizardUser | null;
  initial: { transmission?: Transmission; serviceId?: string; vehicleId?: string; instructorId?: string; duration?: number; date?: string; time?: string; part?: DayPart; promo?: string };
}) {
  const t = useTranslations('booking');
  const tc = useTranslations('common');
  const tt = useTranslations('transmission');
  const te = useTranslations('errors');
  const tv = useTranslations('validation');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const initialVehicle = vehicles.find((v) => v.id === initial.vehicleId);
  const [step, setStep] = useState(0);
  const [transmission, setTransmission] = useState<Transmission | null>(initial.transmission ?? initialVehicle?.transmission ?? null);
  const [serviceId, setServiceId] = useState<string | null>(initial.serviceId ?? null);
  const [vehicleIdRaw, setVehicleId] = useState<string | null>(initial.vehicleId ?? null);
  const [instructorIdRaw, setInstructorId] = useState<string | null>(initial.instructorId ?? null);
  const [durationRaw, setDuration] = useState<number | null>(initial.duration ?? null);
  const [multi, setMulti] = useState(false);
  const [weeks, setWeeks] = useState(1);
  const [cart, setCart] = useState<SlotView[]>([]);
  const [hold, setHold] = useState<{ groupId: string; groupToken: string; expiresAt: string } | null>(null);
  const [held, setHeld] = useState<HeldItem[]>([]);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [contact, setContact] = useState({ fullName: user?.fullName ?? '', phone: user?.phone ?? '', email: user?.email ?? '', notes: '', referralCode: '' });
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<'on_site' | 'online' | 'package' | 'gift_certificate'>(config.payments.onSite ? 'on_site' : 'online');
  const [payDeposit, setPayDeposit] = useState(false);
  const [promo, setPromo] = useState(initial.promo ?? '');
  const [gift, setGift] = useState('');
  const [points, setPoints] = useState(0);
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waitlistDate, setWaitlistDate] = useState<string | null>(null);

  useEffect(() => {
    track('booking_started');
  }, []);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const vehicleOptions = useMemo(
    () => vehicles.filter((v) => (!transmission || v.transmission === transmission) && (!serviceId || v.serviceIds.includes(serviceId))),
    [vehicles, transmission, serviceId],
  );
  // Dependent choices are derived, so a selection that no longer fits (e.g. after switching transmission) is dropped.
  const vehicleId = vehicleIdRaw && vehicleOptions.some((v) => v.id === vehicleIdRaw) ? vehicleIdRaw : null;
  // With a single car for the chosen gearbox there is nothing to choose: show that car instead of "any free car".
  const soleVehicle = transmission && vehicleOptions.length === 1 ? vehicleOptions[0] : null;
  const instructorOptions = useMemo(
    () =>
      instructors.filter(
        (i) =>
          (!transmission || i.transmissions.includes(transmission)) &&
          (!serviceId || i.serviceIds.includes(serviceId)) &&
          (!vehicleId || !config.enforceAssignments || !i.vehicleIds.length || i.vehicleIds.includes(vehicleId)),
      ),
    [instructors, transmission, serviceId, vehicleId, config.enforceAssignments],
  );
  const durationOptions = useMemo(
    () => (service?.durations ?? []).filter((d) => !d.transmission || d.transmission === transmission).sort((a, b) => a.minutes - b.minutes),
    [service, transmission],
  );
  const instructorId = instructorIdRaw && instructorOptions.some((i) => i.id === instructorIdRaw) ? instructorIdRaw : null;
  const duration = durationOptions.length && !durationOptions.some((d) => d.minutes === durationRaw) ? durationOptions[0].minutes : durationRaw;
  const price = durationOptions.find((d) => d.minutes === duration)?.priceTetri ?? null;


  const lessonReady = !!(transmission && serviceId && duration);
  const query = lessonReady ? { service: serviceId!, transmission: transmission!, duration: duration!, vehicle: vehicleId, instructor: instructorId } : null;

  function errorText(code: string, data?: unknown) {
    const d = (data ?? {}) as Record<string, unknown>;
    return te.has(code) ? te(code, d as Record<string, string>) : te('unexpected');
  }

  function selectSlot(slot: SlotView) {
    setError(null);
    if (multi) {
      setCart((c) =>
        c.some((x) => x.start === slot.start)
          ? c.filter((x) => x.start !== slot.start)
          : c.length >= config.maxLessons
            ? c
            : [...c, slot].sort((a, b) => a.start.localeCompare(b.start)),
      );
    } else {
      setCart([slot]);
    }
  }

  async function releaseAll() {
    if (hold) {
      await releaseHoldAction({ groupId: hold.groupId, groupToken: hold.groupToken });
      setHold(null);
      setHeld([]);
      setQuote(null);
    }
  }

  function goToStep(n: number) {
    setError(null);
    if (n <= 1 && hold) {
      // Changing lesson or time releases the reservation so others can book it.
      void releaseAll();
    }
    setStep(n);
    track('booking_step', { step: STEPS[n] });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function createHold(starts: string[], recurring = weeks) {
    if (!query) return;
    startTransition(async () => {
      setError(null);
      const res = await holdSlotsAction({
        serviceId: query.service,
        transmission: query.transmission,
        durationMinutes: query.duration,
        vehicleId: query.vehicle ?? null,
        instructorId: query.instructor ?? null,
        starts,
        groupId: hold?.groupId ?? null,
        groupToken: hold?.groupToken ?? null,
        recurringWeeks: recurring > 1 ? recurring : undefined,
        utm: readUtm(),
      });
      if (!res.ok) {
        setError(errorText(res.error, res.data));
        return;
      }
      const fails = res.data.outcomes.filter((o): o is Extract<typeof o, { ok: false }> => !o.ok);
      setHold({ groupId: res.data.groupId, groupToken: res.data.groupToken, expiresAt: res.data.expiresAt });
      setHeld(res.data.items);
      setFailures(fails.map((f) => ({ start: f.start, sameTimeAnyResource: f.sameTimeAnyResource, alternatives: f.alternatives })));
      track(fails.length ? 'hold_failed' : 'hold_created', { count: res.data.items.length });
      if (!fails.length && res.data.items.length) goToStep(2);
    });
  }

  function continueFromTime() {
    if (!cart.length) {
      setError(t('errors.pickTime'));
      return;
    }
    createHold(
      cart.map((c) => c.start),
      multi ? 1 : weeks,
    );
  }

  function validateContact() {
    const errs: Record<string, string> = {};
    if (contact.fullName.trim().length < 2) errs.fullName = tv('name');
    if (!normalizePhone(contact.phone)) errs.phone = tv('phone');
    if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) errs.email = tv('email');
    setContactErrors(errs);
    return !Object.keys(errs).length;
  }

  function requestQuote(promoCode = promo, loyaltyPoints = points) {
    if (!hold) return;
    startTransition(async () => {
      const res = await quoteAction({ groupId: hold.groupId, groupToken: hold.groupToken, promoCode: promoCode || null, loyaltyPoints: loyaltyPoints || null });
      if (!res.ok) {
        setError(errorText(res.error));
        return;
      }
      setQuote(res.data as QuoteView);
    });
  }

  function continueFromDetails() {
    if (!validateContact()) return;
    requestQuote();
    goToStep(3);
  }

  function confirm() {
    if (!hold) return;
    if (!terms) {
      setError(tv('terms'));
      return;
    }
    startTransition(async () => {
      setError(null);
      const res = await confirmBookingAction({
        groupId: hold.groupId,
        groupToken: hold.groupToken,
        contact: { fullName: contact.fullName, phone: contact.phone, email: contact.email },
        paymentMethod: method,
        payDepositOnly: method === 'online' && payDeposit,
        promoCode: quote?.promo?.ok ? quote.promo.code : null,
        giftCode: method === 'gift_certificate' ? gift : null,
        loyaltyPoints: points || null,
        referralCode: contact.referralCode || null,
        notes: contact.notes || null,
        acceptTerms: true,
        consentMarketing: marketing,
      });
      if (!res.ok) {
        if (res.error === 'slot_taken') {
          setHold(null);
          setHeld([]);
          setCart([]);
          setStep(1);
        }
        setError(errorText(res.error, res.data));
        return;
      }
      track('booking_confirmed', { lessons: res.data.references.length, method });
      if (res.data.redirectUrl) {
        window.location.href = res.data.redirectUrl;
        return;
      }
      router.push(`/booking/confirmation?t=${encodeURIComponent(res.data.manageToken)}`);
    });
  }

  const vehicleLabel = (id: string | null) => (id ? vehicles.find((v) => v.id === id)?.label : (soleVehicle?.label ?? t('anyVehicle')));
  const instructorLabel = (id: string | null) => (id ? instructors.find((i) => i.id === id)?.name : t('anyInstructor'));
  const lessonsCount = held.length || (multi ? cart.length : cart.length ? weeks : 0);
  const estimate = quote ? quote.total : price !== null ? price * Math.max(lessonsCount, 1) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        {/* Stepper */}
        <ol className="mb-8 grid grid-cols-4 gap-2" aria-label={t('progress')}>
          {STEPS.map((s, i) => (
            <li key={s} className="min-w-0">
              <button
                type="button"
                disabled={i > step || pending}
                onClick={() => i < step && goToStep(i)}
                aria-current={i === step ? 'step' : undefined}
                className="group w-full text-left disabled:cursor-default"
              >
                <span className={cn('block h-1 rounded-full transition-colors', i <= step ? 'bg-brand' : 'bg-border')} />
                <span className={cn('mt-2 flex min-w-0 items-center gap-1.5 text-xs font-medium sm:text-[13px]', i <= step ? 'text-brand' : 'text-muted-foreground')}>
                  {i < step && <Check className="size-3.5 shrink-0" aria-hidden />}
                  {/* Phones show the current step's name only; the others keep their number (full names stay available to screen readers). */}
                  <span className={cn('min-w-0 truncate', i !== step && 'sr-only sm:not-sr-only')}>
                    <span className="hidden sm:inline">{i + 1}. </span>
                    {t(`steps.${s}`)}
                  </span>
                  {i !== step && (
                    <span aria-hidden className="sm:hidden">
                      {i + 1}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>

        {error && (
          <Alert variant="danger" className="mb-6">
            {error}
          </Alert>
        )}

        {/* STEP 1 — lesson */}
        {step === 0 && (
          <div className="grid gap-9">
            <fieldset className="grid gap-3">
              <legend className="mb-3 text-[17px] font-semibold">{t('transmissionTitle')}</legend>
              <Segmented
                name="transmission"
                size="lg"
                className="[&>label:has(input:checked)]:border-brand [&>label:has(input:checked)]:shadow-[inset_0_0_0_1px_var(--brand)]"
                value={transmission}
                onChange={(v) => setTransmission(v)}
                options={(['manual', 'automatic'] as const).map((v) => ({
                  value: v,
                  label: tt(v),
                  hint: vehicles.filter((x) => x.transmission === v).map((x) => x.label.split(' · ')[0]).filter((x, i, a) => a.indexOf(x) === i).join(', ') || undefined,
                }))}
              />
            </fieldset>

            <fieldset className="grid gap-3">
              <legend className="mb-3 text-[17px] font-semibold">{t('serviceTitle')}</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {services.map((s) => {
                  const from = s.durations.length ? Math.min(...s.durations.map((d) => d.priceTetri)) : null;
                  const checked = serviceId === s.id;
                  return (
                    <label key={s.id} className={cn('flex cursor-pointer flex-col rounded-md border p-4 transition-[border-color,box-shadow]', checked ? 'border-brand shadow-[inset_0_0_0_1px_var(--brand)]' : 'border-border hover:border-border-strong')}>
                      <input type="radio" name="service" className="sr-only" checked={checked} onChange={() => setServiceId(s.id)} />
                      <span className="font-medium">{s.name}</span>
                      <span className="mt-1 text-[13px] leading-snug text-muted-foreground">{s.short}</span>
                      {from !== null && (
                        <span className="mt-3 text-sm tabular">
                          {tc('from')} <span className="font-semibold">{formatMoney(from, locale)}</span>
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="grid gap-3" disabled={!transmission}>
              <legend className="mb-3 text-[17px] font-semibold">{t('vehicleTitle')}</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {!soleVehicle && <ChoiceCard checked={!vehicleId} onSelect={() => setVehicleId(null)} name="vehicle" title={t('anyVehicle')} text={t('anyVehicleHint')} />}
                {vehicleOptions.map((v) => (
                  <ChoiceCard key={v.id} checked={soleVehicle ? true : vehicleId === v.id} onSelect={() => setVehicleId(soleVehicle ? null : v.id)} name="vehicle" title={v.label} text={`#${v.code} · ${tt(v.transmission)}`}>
                    <div className="mb-2 aspect-[16/7] overflow-hidden rounded-sm bg-surface">
                      {v.photoUrl ? (
                        <img src={v.photoUrl} alt="" className="size-full object-cover" />
                      ) : v.cutoutUrl ? (
                        <img src={v.cutoutUrl} alt="" className="size-full object-contain p-1.5" />
                      ) : (
                        <VehicleRender shape={v.renderShape} color={v.colorHex} className="size-full p-1" />
                      )}
                    </div>
                  </ChoiceCard>
                ))}
              </div>
            </fieldset>

            {config.showInstructors && (
              <fieldset className="grid gap-3" disabled={!transmission}>
                <legend className="mb-3 text-[17px] font-semibold">{t('instructorTitle')}</legend>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <ChoiceCard checked={!instructorId} onSelect={() => setInstructorId(null)} name="instructor" title={t('anyInstructor')} text={t('anyInstructorHint')} />
                  {instructorOptions.map((i) => (
                    <ChoiceCard key={i.id} checked={instructorId === i.id} onSelect={() => setInstructorId(i.id)} name="instructor" title={i.name} text={i.transmissions.map((x) => tt(x)).join(', ')} />
                  ))}
                </div>
              </fieldset>
            )}

            {service && (
              <fieldset className="grid gap-3">
                <legend className="mb-3 text-[17px] font-semibold">{t('durationTitle')}</legend>
                <Segmented
                  name="duration"
                  className="[&>label:has(input:checked)]:border-brand [&>label:has(input:checked)]:shadow-[inset_0_0_0_1px_var(--brand)]"
                  value={duration ? String(duration) : null}
                  onChange={(v) => setDuration(Number(v))}
                  options={durationOptions.map((d) => ({ value: String(d.minutes), label: durationLabel(service.unit, d.minutes, tc as never), hint: formatMoney(d.priceTetri, locale) }))}
                  size="lg"
                />
              </fieldset>
            )}

            <div className="flex justify-end">
              <Button variant="brand" size="lg" disabled={!lessonReady} onClick={() => goToStep(1)}>
                {tc('continue')}
              </Button>
            </div>
          </div>
        )}

        {/* STEP 2 — date & time */}
        {step === 1 && query && (
          <div className="grid gap-7">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-md bg-surface px-4 py-3 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--brand)]"
                  checked={multi}
                  onChange={(e) => {
                    setMulti(e.target.checked);
                    setWeeks(1);
                    setCart((c) => c.slice(0, 1));
                  }}
                />
                {t('multiLessons', { max: config.maxLessons })}
              </label>
              {!multi && config.recurringMaxWeeks > 1 && (
                <label className="flex items-center gap-2">
                  {t('repeatWeekly')}
                  <Select value={String(weeks)} onChange={(e) => setWeeks(Number(e.target.value))} className="h-8 w-auto py-0 text-sm">
                    {Array.from({ length: Math.min(config.recurringMaxWeeks, config.maxLessons) }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? t('noRepeat') : t('weeks', { count: n })}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
            </div>

            <AvailabilityCalendar
              query={query}
              initialDate={initial.date ?? null}
              initialPart={initial.part}
              selected={cart.map((c) => c.start)}
              onSelect={selectSlot}
              onNoSlots={config.waitlist ? (d) => setWaitlistDate(d) : undefined}
            />

            {cart.length > 0 && (
              <div className="rounded-lg border border-border">
                <p className="border-b border-border px-4 py-3 text-sm font-medium">{t('selectedLessons')}</p>
                <ul className="divide-y divide-border">
                  {(multi ? cart : weeks > 1 ? Array.from({ length: weeks }, (_, k) => ({ ...cart[0], start: new Date(Date.parse(cart[0].start) + k * 7 * 86_400_000).toISOString() })) : cart).map((c) => (
                    <li key={c.start} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <span className="tabular">
                        {formatWeekday(toLocalDate(Date.parse(c.start)), locale, 'long')}, {formatDate(c.start, locale, 'medium')} · {formatTime(c.start, locale)}
                      </span>
                      {multi && (
                        <Button variant="ghost" size="icon-sm" aria-label={tc('remove')} onClick={() => setCart((x) => x.filter((y) => y.start !== c.start))}>
                          <Trash2 />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {failures.length > 0 && (
              <div className="grid gap-3 rounded-lg border border-warning/30 bg-warning-soft/50 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-warning">
                  <CircleAlert className="size-4" /> {t('someUnavailable')}
                </p>
                {failures.map((f) => (
                  <div key={f.start} className="grid gap-2 text-sm">
                    <p>
                      {formatDate(f.start, locale, 'medium')} · {formatTime(f.start, locale)} — {t('unavailable')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {f.sameTimeAnyResource && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setVehicleId(null);
                            setInstructorId(null);
                            setFailures((x) => x.filter((y) => y.start !== f.start));
                            createHold([f.start], 1);
                          }}
                        >
                          {t('sameTimeOtherVehicle')}
                        </Button>
                      )}
                      {f.alternatives.slice(0, 5).map((a) => (
                        <Button
                          key={a.start}
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setFailures((x) => x.filter((y) => y.start !== f.start));
                            createHold([a.start], 1);
                          }}
                        >
                          {formatDate(a.start, locale, 'short')} {formatTime(a.start, locale)}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
                {held.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button size="sm" onClick={() => { setFailures([]); goToStep(2); }}>
                      {t('continueWithHeld', { count: held.length })}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between gap-3">
              <Button variant="outline" onClick={() => goToStep(0)}>
                {tc('back')}
              </Button>
              <Button variant="brand" size="lg" disabled={!cart.length || pending} onClick={continueFromTime}>
                {pending && <LoaderCircle className="animate-spin" />}
                {tc('continue')}
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3 — details */}
        {step === 2 && (
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              continueFromDetails();
            }}
            noValidate
          >
            <div>
              <h2 className="text-[17px] font-semibold">{t('detailsTitle')}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{user ? t('detailsSignedIn') : t('detailsGuest')}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('fields.fullName')} htmlFor="fullName" error={contactErrors.fullName} required>
                <Input id="fullName" autoComplete="name" value={contact.fullName} onChange={(e) => setContact({ ...contact, fullName: e.target.value })} aria-invalid={!!contactErrors.fullName} />
              </Field>
              <Field label={t('fields.phone')} htmlFor="phone" error={contactErrors.phone} hint={t('fields.phoneHint')} required>
                <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+995 5XX XX XX XX" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} aria-invalid={!!contactErrors.phone} />
              </Field>
              <Field label={t('fields.email')} htmlFor="email" error={contactErrors.email} hint={t('fields.emailHint')}>
                <Input id="email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} aria-invalid={!!contactErrors.email} />
              </Field>
              {config.referral && (
                <Field label={t('fields.referral')} htmlFor="referral" hint={t('fields.referralHint')}>
                  <Input id="referral" value={contact.referralCode} onChange={(e) => setContact({ ...contact, referralCode: e.target.value.toUpperCase() })} maxLength={20} />
                </Field>
              )}
              <Field label={t('fields.notes')} htmlFor="notes" className="sm:col-span-2">
                <Textarea id="notes" rows={3} maxLength={1000} value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} placeholder={t('fields.notesPlaceholder')} />
              </Field>
            </div>
            <div className="flex justify-between gap-3">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                {tc('back')}
              </Button>
              <Button type="submit" variant="brand" size="lg">
                {tc('continue')}
              </Button>
            </div>
          </form>
        )}

        {/* STEP 4 — review & payment */}
        {step === 3 && (
          <div className="grid gap-7">
            <section>
              <h2 className="mb-3 text-[17px] font-semibold">{t('reviewTitle')}</h2>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {held.map((h) => (
                  <li key={h.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[1fr_auto]">
                    <div>
                      <p className="font-medium">
                        {formatWeekday(toLocalDate(Date.parse(h.start)), locale, 'long')}, {formatDate(h.start, locale, 'medium')} · {formatTime(h.start, locale)}–{formatTime(h.end, locale)}
                      </p>
                      <p className="text-muted-foreground">
                        {[h.service, h.vehicle, config.showInstructors ? h.instructor : null].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-muted-foreground">{h.location}</p>
                    </div>
                    <p className="font-medium tabular sm:text-right">{formatMoney(quote?.items.find((i) => i.id === h.id)?.total ?? h.priceTetri, locale)}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muted-foreground">
                {contact.fullName} · {contact.phone}
                {contact.email ? ` · ${contact.email}` : ''}
              </p>
            </section>

            <section className="grid gap-3">
              <h3 className="font-semibold">{t('promoTitle')}</h3>
              <div className="flex gap-2">
                <Input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder={t('promoPlaceholder')} maxLength={40} className="max-w-xs" aria-label={t('promoTitle')} />
                <Button variant="outline" onClick={() => requestQuote(promo, points)} disabled={pending || !promo}>
                  {t('apply')}
                </Button>
              </div>
              {quote?.promo && <p className={cn('text-sm', quote.promo.ok ? 'text-success' : 'text-danger')}>{quote.promo.ok ? t('promoApplied', { code: quote.promo.code }) : errorText(quote.promo.error ?? 'promo_invalid')}</p>}
              {config.loyalty.enabled && config.loyalty.available >= config.loyalty.minRedeem && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--brand)]"
                    checked={points > 0}
                    onChange={(e) => {
                      const p = e.target.checked ? config.loyalty.available : 0;
                      setPoints(p);
                      requestQuote(promo, p);
                    }}
                  />
                  {t('usePoints', { points: config.loyalty.available })}
                </label>
              )}
            </section>

            <section className="grid gap-3">
              <h3 className="font-semibold">{t('paymentTitle')}</h3>
              <div className="grid gap-2">
                {config.payments.onSite && <PaymentOption value="on_site" current={method} onChange={setMethod} title={t('pay.onSite')} text={t('pay.onSiteHint')} />}
                {config.payments.online && (
                  <PaymentOption value="online" current={method} onChange={setMethod} title={t('pay.online')} text={t('pay.onlineHint')} badge={config.payments.onlineTestMode ? <Badge variant="warning">{t('pay.testMode')}</Badge> : null} />
                )}
                {config.payments.packages && user?.hasPackage && <PaymentOption value="package" current={method} onChange={setMethod} title={t('pay.package')} text={t('pay.packageHint')} />}
                {config.payments.giftCertificates && <PaymentOption value="gift_certificate" current={method} onChange={setMethod} title={t('pay.gift')} text={t('pay.giftHint')} />}
              </div>
              {method === 'gift_certificate' && (
                <Field label={t('pay.giftCode')} htmlFor="gift">
                  <Input id="gift" value={gift} onChange={(e) => setGift(e.target.value.toUpperCase())} maxLength={40} className="max-w-xs" />
                </Field>
              )}
              {method === 'online' && config.payments.deposit && quote && quote.depositTetri > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={payDeposit} onChange={(e) => setPayDeposit(e.target.checked)} />
                  {t('pay.depositOnly', { amount: formatMoney(quote.depositTetri, locale), percent: config.payments.depositPercent })}
                </label>
              )}
            </section>

            <section className="grid gap-3 border-t border-border pt-6">
              <Checkbox
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                label={
                  <>
                    {t.rich('acceptTerms', {
                      terms: (chunks) => (
                        <Link href="/terms" className="underline" target="_blank">
                          {chunks}
                        </Link>
                      ),
                      cancellation: (chunks) => (
                        <Link href="/cancellation-policy" className="underline" target="_blank">
                          {chunks}
                        </Link>
                      ),
                      privacy: (chunks) => (
                        <Link href="/privacy" className="underline" target="_blank">
                          {chunks}
                        </Link>
                      ),
                    })}
                  </>
                }
              />
              <Checkbox checked={marketing} onChange={(e) => setMarketing(e.target.checked)} label={t('marketingConsent')} className="text-muted-foreground" />
              <p className="text-[13px] text-muted-foreground">{t('cancellationNote', { hours: config.cancellationHours })}</p>
            </section>

            <div className="flex justify-between gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>
                {tc('back')}
              </Button>
              <Button variant="brand" size="lg" onClick={confirm} disabled={pending || !quote} aria-busy={pending}>
                {pending && <LoaderCircle className="animate-spin" />}
                {method === 'online' ? t('payAndConfirm') : t('confirm')}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-[calc(var(--header-height)+24px)] lg:self-start">
        <div className="rounded-lg border border-border bg-background">
          <p className="border-b border-border px-5 py-4 text-[15px] font-semibold">{t('summary')}</p>
          <dl className="grid gap-3 px-5 py-4 text-sm">
            <SummaryRow label={t('summaryRows.transmission')} value={transmission ? tt(transmission) : '—'} />
            <SummaryRow label={t('summaryRows.lesson')} value={service?.name ?? '—'} />
            <SummaryRow label={t('summaryRows.vehicle')} value={held.length && new Set(held.map((h) => h.vehicle)).size === 1 ? held[0].vehicle : (vehicleLabel(vehicleId) ?? '—')} />
            {config.showInstructors && <SummaryRow label={t('summaryRows.instructor')} value={held.length && new Set(held.map((h) => h.instructor)).size === 1 ? held[0].instructor : (instructorLabel(instructorId) ?? '—')} />}
            <SummaryRow label={t('summaryRows.duration')} value={duration && service ? durationLabel(service.unit, duration, tc as never) : '—'} />
            <SummaryRow label={t('summaryRows.lessons')} value={lessonsCount ? String(lessonsCount) : '—'} />
          </dl>
          {quote && quote.discount > 0 && (
            <div className="grid gap-1.5 border-t border-border px-5 py-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('subtotal')}</span>
                <span className="tabular">{formatMoney(quote.subtotal, locale)}</span>
              </div>
              <div className="flex justify-between text-success">
                <span>{t('discount')}</span>
                <span className="tabular">−{formatMoney(quote.discount, locale)}</span>
              </div>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-border px-5 py-4">
            <span className="text-sm font-medium">{quote ? t('total') : t('estimate')}</span>
            <span className="text-xl font-semibold tabular">{estimate !== null ? formatMoney(estimate, locale) : '—'}</span>
          </div>
          {hold && held.length > 0 && (
            <p className="flex items-center gap-2 border-t border-border bg-surface/70 px-5 py-3 text-[13px] text-muted-foreground">
              <Clock className="size-4 shrink-0" aria-hidden />
              {t('reservedUntil', { time: formatTime(hold.expiresAt, locale) })}
            </p>
          )}
        </div>
        <p className="mt-3 px-1 text-xs leading-relaxed text-muted-foreground">{t('priceNote')}</p>
      </aside>

      {waitlistDate && query && (
        <WaitlistDialog
          open={!!waitlistDate}
          onOpenChange={(o) => !o && setWaitlistDate(null)}
          date={waitlistDate}
          query={query}
          defaults={{ fullName: contact.fullName, phone: contact.phone, email: contact.email }}
        />
      )}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function ChoiceCard({ checked, onSelect, name, title, text, children }: { checked: boolean; onSelect: () => void; name: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer flex-col rounded-md border p-3.5 transition-[border-color,box-shadow]', checked ? 'border-brand shadow-[inset_0_0_0_1px_var(--brand)]' : 'border-border hover:border-border-strong')}>
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onSelect} />
      {children}
      <span className="text-sm font-medium">{title}</span>
      {text && <span className="mt-0.5 text-xs text-muted-foreground">{text}</span>}
    </label>
  );
}

function PaymentOption<T extends string>({ value, current, onChange, title, text, badge }: { value: T; current: T; onChange: (v: T) => void; title: string; text: string; badge?: React.ReactNode }) {
  const checked = value === current;
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-[border-color,box-shadow]', checked ? 'border-brand shadow-[inset_0_0_0_1px_var(--brand)]' : 'border-border hover:border-border-strong')}>
      <input type="radio" name="payment" checked={checked} onChange={() => onChange(value)} className="mt-1 size-4 accent-[var(--brand)]" />
      <span className="grid gap-0.5">
        <span className="flex items-center gap-2 text-sm font-medium">
          {title} {badge}
        </span>
        <span className="text-[13px] text-muted-foreground">{text}</span>
      </span>
    </label>
  );
}


