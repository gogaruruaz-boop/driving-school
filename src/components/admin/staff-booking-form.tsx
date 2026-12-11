'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select, Textarea, Checkbox } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { createStaffBookingAction, searchStudentsAction } from '@/app/[locale]/admin/bookings/actions';
import { formatPhone } from '@/lib/phone';

type Opt = { id: string; label: string };

export function StaffBookingForm({
  services,
  vehicles,
  instructors,
  initial,
}: {
  services: { id: string; label: string; durations: { minutes: number; price: number; transmission: string | null }[] }[];
  vehicles: (Opt & { transmission: string })[];
  instructors: (Opt & { transmissions: string[] })[];
  initial: { date?: string; time?: string; vehicleId?: string; instructorId?: string; source?: 'admin' | 'walk_in' | 'phone' };
}) {
  const t = useTranslations('admin.newBooking');
  const tt = useTranslations('transmission');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, start] = useTransition();
  const iv = vehicles.find((v) => v.id === initial.vehicleId);
  const [f, setF] = useState({
    serviceId: services[0]?.id ?? '',
    transmission: (iv?.transmission as 'manual' | 'automatic') ?? 'automatic',
    durationMinutes: 60,
    date: initial.date ?? '',
    time: initial.time ?? '10:00',
    vehicleId: initial.vehicleId ?? '',
    instructorId: initial.instructorId ?? '',
    studentId: '',
    fullName: '',
    phone: '',
    email: '',
    source: initial.source ?? ('walk_in' as 'admin' | 'walk_in' | 'phone'),
    price: '',
    notes: '',
    internalNotes: '',
    notify: true,
  });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ id: string; full_name: string; phone: string }[]>([]);
  const [picked, setPicked] = useState<{ id: string; full_name: string; phone: string } | null>(null);
  const [error, setError] = useState<{ msg: string; alternatives?: { start: string }[] } | null>(null);

  const service = services.find((s) => s.id === f.serviceId);
  const durations = useMemo(() => (service?.durations ?? []).filter((d) => !d.transmission || d.transmission === f.transmission), [service, f.transmission]);
  // A duration that does not exist for the chosen lesson type falls back to the first available one.
  const durationMinutes = durations.length && !durations.some((d) => d.minutes === f.durationMinutes) ? durations[0].minutes : f.durationMinutes;

  useEffect(() => {
    if (query.trim().length < 2) return;
    const id = setTimeout(async () => {
      const res = await searchStudentsAction(query);
      if (res.ok) setResults(res.data);
    }, 250);
    return () => clearTimeout(id);
  }, [query]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      setError(null);
      const res = await createStaffBookingAction({ ...f, durationMinutes, studentId: picked?.id ?? '' });
      if (!res.ok) {
        const data = res.data as { alternatives?: { start: string }[] } | undefined;
        setError({ msg: te.has(res.error) ? te(res.error) : te('unexpected'), alternatives: data?.alternatives });
        return;
      }
      toast.success(t('created', { reference: res.data.reference }));
      router.push(`/admin/bookings/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-6">
      {error && (
        <Alert variant="danger" title={error.msg}>
          {error.alternatives?.length ? (
            <span>
              {t('alternatives')}:{' '}
              {error.alternatives.slice(0, 6).map((a) => (
                <button
                  key={a.start}
                  type="button"
                  className="mr-2 underline"
                  onClick={() => {
                    const d = new Date(a.start);
                    const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
                    const [dd, tt2] = local.split(', ');
                    setF({ ...f, date: dd, time: tt2 });
                  }}
                >
                  {new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tbilisi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(a.start))}
                </button>
              ))}
            </span>
          ) : null}
        </Alert>
      )}
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-semibold">{t('source')}</legend>
        <Segmented
          name="source"
          value={f.source}
          onChange={(v) => setF({ ...f, source: v })}
          options={(['walk_in', 'phone', 'admin'] as const).map((v) => ({ value: v, label: t(`sources.${v}`) }))}
        />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('service')} htmlFor="svc">
          <Select id="svc" value={f.serviceId} onChange={(e) => setF({ ...f, serviceId: e.target.value })}>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('transmission')} htmlFor="tr">
          <Select id="tr" value={f.transmission} onChange={(e) => setF({ ...f, transmission: e.target.value as 'manual', vehicleId: '' })}>
            <option value="manual">{tt('manual')}</option>
            <option value="automatic">{tt('automatic')}</option>
          </Select>
        </Field>
        <Field label={t('duration')} htmlFor="du">
          <Select id="du" value={durationMinutes} onChange={(e) => setF({ ...f, durationMinutes: Number(e.target.value) })}>
            {durations.map((d) => (
              <option key={d.minutes} value={d.minutes}>
                {d.minutes} min · {(d.price / 100).toFixed(0)} ₾
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('priceOverride')} htmlFor="pr" hint={t('priceOverrideHint')}>
          <Input id="pr" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="₾" />
        </Field>
        <Field label={t('date')} htmlFor="dt" required>
          <Input id="dt" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </Field>
        <Field label={t('time')} htmlFor="tm" required>
          <Input id="tm" type="time" step={900} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} required />
        </Field>
        <Field label={t('vehicle')} htmlFor="vh">
          <Select id="vh" value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value })}>
            <option value="">{t('auto')}</option>
            {vehicles.filter((v) => v.transmission === f.transmission).map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('instructor')} htmlFor="in">
          <Select id="in" value={f.instructorId} onChange={(e) => setF({ ...f, instructorId: e.target.value })}>
            <option value="">{t('auto')}</option>
            {instructors.filter((i) => i.transmissions.includes(f.transmission)).map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <fieldset className="grid gap-3 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-semibold">{t('student')}</legend>
        {picked ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>
              <span className="font-medium">{picked.full_name}</span> · <span className="tabular">{formatPhone(picked.phone)}</span>
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(null)}>
              {t('change')}
            </Button>
          </div>
        ) : (
          <>
            <Field label={t('findStudent')} htmlFor="sq" hint={t('findStudentHint')}>
              <Input id="sq" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
            </Field>
            {query.trim().length >= 2 && results.length > 0 && (
              <ul className="divide-y divide-border rounded-md border border-border">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-surface" onClick={() => setPicked(r)}>
                      <span>{r.full_name}</span>
                      <span className="text-muted-foreground tabular">{formatPhone(r.phone)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">{t('orNew')}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input placeholder={t('fullName')} value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} aria-label={t('fullName')} />
              <Input placeholder={t('phone')} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} aria-label={t('phone')} />
              <Input placeholder={t('email')} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-label={t('email')} />
            </div>
          </>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('customerNotes')} htmlFor="cn">
          <Textarea id="cn" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </Field>
        <Field label={t('internalNotes')} htmlFor="inn">
          <Textarea id="inn" rows={2} value={f.internalNotes} onChange={(e) => setF({ ...f, internalNotes: e.target.value })} />
        </Field>
      </div>
      <Checkbox checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} label={t('notify')} />
      <div>
        <Button type="submit" variant="brand" size="lg" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {t('submit')}
        </Button>
      </div>
    </form>
  );
}
