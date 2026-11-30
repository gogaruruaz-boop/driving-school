'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import {
  bookingStatusAction,
  reassignOptionsAction,
  recordPaymentAction,
  refundAction,
  resendConfirmationAction,
  staffCancelAction,
  staffReassignAction,
  staffRescheduleAction,
  updateInternalNotesAction,
} from '@/app/[locale]/admin/bookings/actions';
import { localToUtc, toLocalDate, toLocalTime } from '@/lib/time';
import { useNow } from '@/lib/use-now';

type Opt = { id: string; label: string };

function useRun() {
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const res = await fn();
        if (!res.ok) {
          toast.error(te.has(res.error!) ? te(res.error!) : te('unexpected'));
          resolve(false);
          return;
        }
        toast.success(tc('saved'));
        done?.();
        router.refresh();
        resolve(true);
      }),
    );
  return { pending, run };
}

export function BookingActions({
  booking,
  vehicles,
  instructors,
  canManage,
  canPay,
  canRefund,
  payments,
}: {
  booking: { id: string; status: string; startsAt: string; totalTetri: number; paidTetri: number; internalNotes: string | null; vehicleId: string; instructorId: string };
  vehicles: Opt[];
  instructors: Opt[];
  canManage: boolean;
  canPay: boolean;
  canRefund: boolean;
  payments: { id: string; reference: string; amountTetri: number; refundedTetri: number; status: string }[];
}) {
  const t = useTranslations('admin.booking');
  const tc = useTranslations('common');
  const { pending, run } = useRun();
  const [reason, setReason] = useState('');
  const [resOpen, setResOpen] = useState(false);
  const [resDate, setResDate] = useState(toLocalDate(Date.parse(booking.startsAt)));
  const [resTime, setResTime] = useState(toLocalTime(Date.parse(booking.startsAt)));
  const [reaOpen, setReaOpen] = useState(false);
  const [options, setOptions] = useState<{ vehicleIds: string[]; instructorIds: string[]; pairs: { vehicleId: string; instructorId: string }[] } | null>(null);
  const [reaVehicle, setReaVehicle] = useState(booking.vehicleId);
  const [reaInstructor, setReaInstructor] = useState(booking.instructorId);
  const [payOpen, setPayOpen] = useState(false);
  const [pay, setPay] = useState({ method: 'cash', amount: String(Math.max(0, booking.totalTetri - booking.paidTetri) / 100), note: '' });
  const [refund, setRefund] = useState<{ paymentId: string; amount: string; reason: string } | null>(null);
  const [notes, setNotes] = useState(booking.internalNotes ?? '');
  const active = ['pending', 'confirmed'].includes(booking.status);
  const now = useNow();
  const past = Date.parse(booking.startsAt) <= now;

  return (
    <div className="grid gap-4">
      {canManage && (
        <div className="flex flex-wrap gap-2">
          {booking.status === 'pending' && (
            <Button size="sm" disabled={pending} onClick={() => run(() => bookingStatusAction(booking.id, 'confirm'))}>
              {t('confirm')}
            </Button>
          )}
          {active && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => bookingStatusAction(booking.id, 'check_in'))}>
              {t('checkIn')}
            </Button>
          )}
          {active && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => bookingStatusAction(booking.id, 'start'))}>
              {t('start')}
            </Button>
          )}
          {(active || booking.status === 'in_progress') && past && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => bookingStatusAction(booking.id, 'complete'))}>
              {t('complete')}
            </Button>
          )}
          {active && past && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => bookingStatusAction(booking.id, 'no_show'))}>
              {t('noShow')}
            </Button>
          )}
          {active && (
            <Button size="sm" variant="outline" onClick={() => setResOpen(true)}>
              {t('reschedule')}
            </Button>
          )}
          {active && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                setReaOpen(true);
                const res = await reassignOptionsAction(booking.id);
                if (res.ok) setOptions(res.data);
              }}
            >
              {t('reassign')}
            </Button>
          )}
          {active && (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resendConfirmationAction(booking.id))}>
              {t('resend')}
            </Button>
          )}
          {(active || booking.status === 'hold') && (
            <ConfirmButton
              trigger={
                <Button size="sm" variant="destructive-outline">
                  {t('cancel')}
                </Button>
              }
              title={t('cancelTitle')}
              description={t('cancelText')}
              confirmLabel={t('cancel')}
              cancelLabel={tc('back')}
              onConfirm={() => run(() => staffCancelAction(booking.id, reason))}
            >
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('reason')} rows={2} />
            </ConfirmButton>
          )}
        </div>
      )}

      {canPay && booking.status !== 'cancelled' && booking.totalTetri > booking.paidTetri && (
        <Button size="sm" variant="brand" className="w-fit" onClick={() => setPayOpen(true)}>
          {t('recordPayment')}
        </Button>
      )}

      {canRefund && payments.some((p) => p.status === 'succeeded' && p.amountTetri > p.refundedTetri) && (
        <div className="flex flex-wrap gap-2">
          {payments
            .filter((p) => p.status === 'succeeded' && p.amountTetri > p.refundedTetri)
            .map((p) => (
              <Button key={p.id} size="sm" variant="ghost" onClick={() => setRefund({ paymentId: p.id, amount: String((p.amountTetri - p.refundedTetri) / 100), reason: '' })}>
                {t('refund')} {p.reference}
              </Button>
            ))}
        </div>
      )}

      {canManage && (
        <div className="grid gap-2">
          <Field label={t('internalNotes')} htmlFor="notes" hint={t('internalNotesHint')}>
            <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} />
          </Field>
          <Button size="sm" variant="outline" className="w-fit" disabled={pending} onClick={() => run(() => updateInternalNotesAction(booking.id, notes))}>
            {tc('save')}
          </Button>
        </div>
      )}

      <Dialog open={resOpen} onOpenChange={setResOpen}>
        <DialogContent title={t('reschedule')} description={t('rescheduleText')} closeLabel={tc('close')}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tc('date')} htmlFor="rd">
              <Input id="rd" type="date" value={resDate} onChange={(e) => setResDate(e.target.value)} />
            </Field>
            <Field label={tc('time')} htmlFor="rt">
              <Input id="rt" type="time" step={900} value={resTime} onChange={(e) => setResTime(e.target.value)} />
            </Field>
          </div>
          <Button
            disabled={pending}
            onClick={() => run(() => staffRescheduleAction({ bookingId: booking.id, start: new Date(localToUtc(resDate, resTime)).toISOString() }), () => setResOpen(false))}
          >
            {t('reschedule')}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={reaOpen} onOpenChange={setReaOpen}>
        <DialogContent title={t('reassign')} description={t('reassignText')} closeLabel={tc('close')}>
          {!options ? (
            <p className="text-sm text-muted-foreground">{tc('loading')}</p>
          ) : !options.pairs.length ? (
            <p className="text-sm text-muted-foreground">{t('noOptions')}</p>
          ) : (
            <div className="grid gap-3">
              <Field label={t('vehicle')} htmlFor="rv">
                <Select id="rv" value={reaVehicle} onChange={(e) => setReaVehicle(e.target.value)}>
                  {vehicles.filter((v) => options.vehicleIds.includes(v.id) || v.id === booking.vehicleId).map((v) => (
                    <option key={v.id} value={v.id} disabled={!options.vehicleIds.includes(v.id)}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('instructor')} htmlFor="ri">
                <Select id="ri" value={reaInstructor} onChange={(e) => setReaInstructor(e.target.value)}>
                  {instructors.filter((i) => options.instructorIds.includes(i.id) || i.id === booking.instructorId).map((i) => (
                    <option key={i.id} value={i.id} disabled={!options.instructorIds.includes(i.id)}>
                      {i.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <p className="text-xs text-muted-foreground">{t('reassignNotify')}</p>
              <Button disabled={pending} onClick={() => run(() => staffReassignAction({ bookingId: booking.id, vehicleId: reaVehicle, instructorId: reaInstructor }), () => setReaOpen(false))}>
                {t('reassign')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent title={t('recordPayment')} closeLabel={tc('close')}>
          <div className="grid gap-3">
            <Field label={t('method')} htmlFor="pm">
              <Select id="pm" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                <option value="cash">{t('methods.cash')}</option>
                <option value="card_on_site">{t('methods.card_on_site')}</option>
                <option value="bank_transfer">{t('methods.bank_transfer')}</option>
              </Select>
            </Field>
            <Field label={t('amount')} htmlFor="pa">
              <Input id="pa" inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
            </Field>
            <Field label={tc('notes')} htmlFor="pn">
              <Input id="pn" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} maxLength={300} />
            </Field>
            <Button disabled={pending} onClick={() => run(() => recordPaymentAction({ bookingId: booking.id, ...pay }), () => setPayOpen(false))}>
              {t('recordPayment')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!refund} onOpenChange={(o) => !o && setRefund(null)}>
        <DialogContent title={t('refund')} description={t('refundText')} closeLabel={tc('close')}>
          {refund && (
            <div className="grid gap-3">
              <Field label={t('amount')} htmlFor="ra">
                <Input id="ra" inputMode="decimal" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} />
              </Field>
              <Field label={t('reason')} htmlFor="rr">
                <Input id="rr" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} maxLength={300} />
              </Field>
              <Button variant="destructive" disabled={pending} onClick={() => run(() => refundAction(refund), () => setRefund(null))}>
                {t('refund')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
