'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CalendarClock, Heart, LayoutDashboard, ListChecks, TrendingUp, UserRound, Wallet, X } from 'lucide-react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea, Checkbox } from '@/components/ui/input';
import { AvailabilityCalendar, type SlotView } from '@/components/booking/availability-calendar';
import { buyPackageAction, cancelMyBookingAction, exportMyDataAction, markNotificationsReadAction, requestDeletionAction, rescheduleMyBookingAction, toggleFavoriteAction, updateMyPreferencesAction } from '@/app/[locale]/account/actions';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/account', key: 'overview', Icon: LayoutDashboard },
  { href: '/account/lessons', key: 'lessons', Icon: ListChecks },
  { href: '/account/progress', key: 'progress', Icon: TrendingUp },
  { href: '/account/payments', key: 'payments', Icon: Wallet },
  { href: '/account/profile', key: 'profile', Icon: UserRound },
] as const;

export function PortalNav() {
  const t = useTranslations('account.nav');
  const pathname = usePathname();
  const active = (h: string) => (h === '/account' ? pathname === h : pathname.startsWith(h));
  return (
    <>
      <nav aria-label={t('label')} className="hidden border-b border-border md:block">
        <ul className="flex gap-1">
          {NAV.map(({ href, key }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? 'page' : undefined} className={cn('-mb-px inline-block border-b-2 px-3 py-3 text-sm', active(href) ? 'border-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                {t(key)}
              </Link>
            </li>
          ))}
          <li className="ml-auto">
            <Link href="/account/rewards" className={cn('-mb-px inline-block border-b-2 px-3 py-3 text-sm', active('/account/rewards') ? 'border-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {t('rewards')}
            </Link>
          </li>
          <li>
            <Link href="/account/notifications" className={cn('-mb-px inline-block border-b-2 px-3 py-3 text-sm', active('/account/notifications') ? 'border-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {t('notifications')}
            </Link>
          </li>
        </ul>
      </nav>
      <nav aria-label={t('label')} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="grid grid-cols-[repeat(5,minmax(0,1fr))]">
          {NAV.map(({ href, key, Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? 'page' : undefined} className={cn('flex flex-col items-center gap-1 py-2.5 text-[10px] tracking-[-0.01em]', active(href) ? 'text-foreground' : 'text-muted-foreground')}>
                <Icon className="size-5" />
                <span className="max-w-full truncate px-0.5">{t(key)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function useRun() {
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, start] = useTransition();
  return {
    pending,
    run: (fn: () => Promise<{ ok: boolean; error?: string; data?: unknown }>, okMsg?: string, after?: (data: unknown) => void) =>
      new Promise<boolean>((resolve) =>
        start(async () => {
          const r = await fn();
          if (!r.ok) {
            toast.error(te.has(r.error!) ? te(r.error!, (r.data ?? {}) as Record<string, string>) : te('unexpected'));
            return resolve(false);
          }
          if (okMsg) toast.success(okMsg);
          after?.(r.data);
          router.refresh();
          resolve(true);
        }),
      ),
  };
}

export function LessonActions({ lesson }: { lesson: { id: string; serviceId: string; transmission: 'manual' | 'automatic'; durationMinutes: number; vehicleId: string | null; instructorId: string | null; canCancel: boolean; canReschedule: boolean } }) {
  const t = useTranslations('account.lessons');
  const tc = useTranslations('common');
  const { pending, run } = useRun();
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<SlotView | null>(null);
  const [reason, setReason] = useState('');
  return (
    <div className="flex flex-wrap gap-2">
      {lesson.canReschedule && (
        <>
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <CalendarClock />
            {t('reschedule')}
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent title={t('rescheduleTitle')} className="max-w-3xl" closeLabel={tc('close')}>
              <AvailabilityCalendar query={{ service: lesson.serviceId, transmission: lesson.transmission, duration: lesson.durationMinutes, vehicle: lesson.vehicleId, instructor: lesson.instructorId, exclude: lesson.id }} selected={slot ? [slot.start] : []} onSelect={setSlot} />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>
                  {tc('cancel')}
                </Button>
                <Button variant="brand" disabled={!slot || pending} onClick={() => run(() => rescheduleMyBookingAction(lesson.id, slot!.start), t('rescheduled'), () => setOpen(false))}>
                  {t('confirmReschedule')}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      {lesson.canCancel && (
        <ConfirmButton
          trigger={
            <Button size="sm" variant="destructive-outline">
              <X />
              {t('cancel')}
            </Button>
          }
          title={t('cancelTitle')}
          description={t('cancelText')}
          confirmLabel={t('cancel')}
          cancelLabel={tc('back')}
          onConfirm={() => run(() => cancelMyBookingAction(lesson.id, reason), t('cancelled'))}
        >
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('reason')} rows={2} />
        </ConfirmButton>
      )}
    </div>
  );
}

export function FavoriteButton({ type, id, active, label }: { type: 'vehicle' | 'instructor'; id: string; active: boolean; label: string }) {
  const { pending, run } = useRun();
  return (
    <button type="button" disabled={pending} onClick={() => run(() => toggleFavoriteAction(type, id))} aria-pressed={active} aria-label={label} className="rounded-full p-1.5 hover:bg-surface">
      <Heart className={cn('size-4', active ? 'fill-danger text-danger' : 'text-muted-foreground')} />
    </button>
  );
}

export function BuyPackageButton({ packageId, label, disabled }: { packageId: string; label: string; disabled?: boolean }) {
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="brand" disabled={pending || disabled} onClick={() => run(() => buyPackageAction(packageId), undefined, (d) => (window.location.href = (d as { redirectUrl: string }).redirectUrl))}>
      {label}
    </Button>
  );
}

export function MarkReadButton() {
  const t = useTranslations('account.notifications');
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => markNotificationsReadAction())}>
      {t('markRead')}
    </Button>
  );
}

export function PreferencesForm({ initial }: { initial: { fullName: string; locale: string; preferredTransmission: string; consentSms: boolean; consentEmail: boolean; consentWhatsapp: boolean; consentTelegram: boolean; consentMarketing: boolean } }) {
  const t = useTranslations('account.profile');
  const tt = useTranslations('transmission');
  const tc = useTranslations('common');
  const [f, setF] = useState(initial);
  const { pending, run } = useRun();
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => updateMyPreferencesAction(f), tc('saved')); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('fullName')} htmlFor="pf-n"><Input id="pf-n" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        <Field label={t('language')} htmlFor="pf-l">
          <Select id="pf-l" value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value })}>
            <option value="ka">ქართული</option><option value="en">English</option><option value="ru">Русский</option>
          </Select>
        </Field>
        <Field label={t('transmission')} htmlFor="pf-t">
          <Select id="pf-t" value={f.preferredTransmission} onChange={(e) => setF({ ...f, preferredTransmission: e.target.value })}>
            <option value="">—</option><option value="manual">{tt('manual')}</option><option value="automatic">{tt('automatic')}</option>
          </Select>
        </Field>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t('communication')}</legend>
        <p className="mb-1 text-xs text-muted-foreground">{t('communicationHint')}</p>
        <Checkbox checked={f.consentSms} onChange={(e) => setF({ ...f, consentSms: e.target.checked })} label={t('sms')} />
        <Checkbox checked={f.consentEmail} onChange={(e) => setF({ ...f, consentEmail: e.target.checked })} label={t('email')} />
        <Checkbox checked={f.consentWhatsapp} onChange={(e) => setF({ ...f, consentWhatsapp: e.target.checked })} label={t('whatsapp')} />
        <Checkbox checked={f.consentTelegram} onChange={(e) => setF({ ...f, consentTelegram: e.target.checked })} label={t('telegram')} />
        <Checkbox checked={f.consentMarketing} onChange={(e) => setF({ ...f, consentMarketing: e.target.checked })} label={t('marketing')} />
      </fieldset>
      <Button type="submit" size="sm" className="w-fit" disabled={pending}>{tc('save')}</Button>
    </form>
  );
}

export function PrivacyControls({ deletionRequested }: { deletionRequested: boolean }) {
  const t = useTranslations('account.profile');
  const tc = useTranslations('common');
  const { pending, run } = useRun();
  const [note, setNote] = useState('');
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{t('privacyText')}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() =>
            run(() => exportMyDataAction(), undefined, (json) => {
              const blob = new Blob([json as string], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'my-data.json';
              a.click();
            })
          }
        >
          {t('export')}
        </Button>
        {deletionRequested ? (
          <span className="self-center text-sm text-muted-foreground">{t('deletionPending')}</span>
        ) : (
          <ConfirmButton trigger={<Button size="sm" variant="destructive-outline">{t('requestDeletion')}</Button>} title={t('deletionTitle')} description={t('deletionText')} confirmLabel={t('requestDeletion')} cancelLabel={tc('cancel')} onConfirm={() => run(() => requestDeletionAction(note), t('deletionRequested'))}>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={t('deletionNote')} />
          </ConfirmButton>
        )}
      </div>
    </div>
  );
}
