'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CalendarClock, X } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { AvailabilityCalendar, type SlotView } from './availability-calendar';
import { cancelByTokenAction, rescheduleByTokenAction } from '@/app/[locale]/(site)/manage/actions';

export function ManageBookingActions({
  token,
  booking,
}: {
  token: string;
  booking: {
    id: string;
    canCancel: boolean;
    lateCancel: boolean;
    canReschedule: boolean;
    serviceId: string;
    transmission: 'manual' | 'automatic';
    durationMinutes: number;
    vehicleId: string | null;
    instructorId: string | null;
  };
}) {
  const t = useTranslations('manage');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<SlotView | null>(null);
  const [pending, start] = useTransition();

  const err = (code: string) => (te.has(code) ? te(code) : te('unexpected'));

  return (
    <div className="flex flex-wrap gap-2">
      {booking.canReschedule && (
        <>
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <CalendarClock />
            {t('reschedule')}
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent title={t('rescheduleTitle')} description={t('rescheduleText')} className="max-w-3xl" closeLabel={tc('close')}>
              <AvailabilityCalendar
                query={{ service: booking.serviceId, transmission: booking.transmission, duration: booking.durationMinutes, vehicle: booking.vehicleId, instructor: booking.instructorId, exclude: booking.id }}
                selected={slot ? [slot.start] : []}
                onSelect={setSlot}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>
                  {tc('cancel')}
                </Button>
                <Button
                  variant="brand"
                  disabled={!slot || pending}
                  onClick={() =>
                    start(async () => {
                      const res = await rescheduleByTokenAction({ token, bookingId: booking.id, start: slot!.start });
                      if (!res.ok) {
                        toast.error(err(res.error));
                        return;
                      }
                      toast.success(t('rescheduled'));
                      setOpen(false);
                      router.refresh();
                    })
                  }
                >
                  {t('confirmReschedule')}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      {booking.canCancel && (
        <ConfirmButton
          trigger={
            <Button variant="destructive-outline" size="sm">
              <X />
              {t('cancel')}
            </Button>
          }
          title={t('cancelTitle')}
          description={booking.lateCancel ? t('cancelLateText') : t('cancelText')}
          confirmLabel={t('confirmCancel')}
          cancelLabel={t('keep')}
          onConfirm={async () => {
            const res = await cancelByTokenAction({ token, bookingId: booking.id, reason });
            if (!res.ok) {
              toast.error(err(res.error));
              return false;
            }
            toast.success(t('cancelled'));
            router.refresh();
          }}
        >
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('reasonPlaceholder')} maxLength={500} rows={2} />
        </ConfirmButton>
      )}
    </div>
  );
}
