'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Checkbox } from '@/components/ui/input';
import { clearBrandImageAction, saveSettingsAction, uploadBrandImageAction } from '@/app/[locale]/admin/settings/actions';
import type { BusinessSettings } from '@/lib/settings-schema';

type FieldSpec = { path: string; type: 'text' | 'i18n' | 'number' | 'bool' | 'color' | 'select' | 'time'; options?: string[] };

const SECTIONS: { id: string; fields: FieldSpec[] }[] = [
  {
    id: 'brand',
    fields: [
      { path: 'brand.name', type: 'i18n' },
      { path: 'brand.tagline', type: 'i18n' },
      { path: 'brand.accentColor', type: 'color' },
    ],
  },
  {
    id: 'contact',
    fields: [
      { path: 'contact.phone', type: 'text' },
      { path: 'contact.email', type: 'text' },
      { path: 'contact.whatsapp', type: 'text' },
      { path: 'contact.telegram', type: 'text' },
      { path: 'contact.address', type: 'i18n' },
      { path: 'contact.city', type: 'i18n' },
      { path: 'contact.mapUrl', type: 'text' },
      { path: 'contact.mapEmbedUrl', type: 'text' },
      { path: 'contact.googleReviewUrl', type: 'text' },
      { path: 'contact.workingHours', type: 'i18n' },
      { path: 'company.legalName', type: 'text' },
      { path: 'company.registrationNumber', type: 'text' },
    ],
  },
  { id: 'social', fields: ['facebook', 'instagram', 'tiktok', 'youtube'].map((k) => ({ path: `social.${k}`, type: 'text' as const })) },
  {
    id: 'theory',
    fields: [
      { path: 'theory.enabled', type: 'bool' },
      { path: 'theory.priceGel', type: 'number' },
    ],
  },
  {
    id: 'booking',
    fields: [
      { path: 'booking.slotIntervalMinutes', type: 'select', options: ['15', '30', '60'] },
      { path: 'booking.bufferMinutes', type: 'number' },
      { path: 'booking.minLeadMinutes', type: 'number' },
      { path: 'booking.sameDayBooking', type: 'bool' },
      { path: 'booking.sameDayCutoff', type: 'time' },
      { path: 'booking.maxAdvanceDays', type: 'number' },
      { path: 'booking.holdMinutes', type: 'number' },
      { path: 'booking.onlinePaymentHoldMinutes', type: 'number' },
      { path: 'booking.autoConfirm', type: 'bool' },
      { path: 'booking.allowStudentCancel', type: 'bool' },
      { path: 'booking.cancellationNoticeHours', type: 'number' },
      { path: 'booking.allowLateCancellation', type: 'bool' },
      { path: 'booking.allowStudentReschedule', type: 'bool' },
      { path: 'booking.rescheduleNoticeHours', type: 'number' },
      { path: 'booking.maxReschedules', type: 'number' },
      { path: 'booking.maxLessonsPerStudentPerDay', type: 'number' },
      { path: 'booking.maxLessonsPerCheckout', type: 'number' },
      { path: 'booking.recurringMaxWeeks', type: 'number' },
      { path: 'booking.vehicleAllocation', type: 'select', options: ['balanced', 'priority', 'continuity'] },
      { path: 'booking.instructorAllocation', type: 'select', options: ['continuity', 'balanced', 'priority'] },
      { path: 'booking.enforceInstructorVehicleAssignment', type: 'bool' },
      { path: 'booking.waitlistEnabled', type: 'bool' },
      { path: 'booking.waitlistPriority', type: 'select', options: ['fifo', 'priority_then_fifo'] },
      { path: 'booking.waitlistOfferMinutes', type: 'number' },
    ],
  },
  {
    id: 'payments',
    fields: [
      { path: 'payments.onSite', type: 'bool' },
      { path: 'payments.online', type: 'bool' },
      { path: 'payments.preferredProvider', type: 'select', options: ['bog', 'tbc', 'test'] },
      { path: 'payments.depositEnabled', type: 'bool' },
      { path: 'payments.depositPercent', type: 'number' },
      { path: 'payments.packages', type: 'bool' },
      { path: 'payments.giftCertificates', type: 'bool' },
    ],
  },
  {
    id: 'loyalty',
    fields: [
      { path: 'loyalty.enabled', type: 'bool' },
      { path: 'loyalty.pointsPerLesson', type: 'number' },
      { path: 'loyalty.pointValueTetri', type: 'number' },
      { path: 'loyalty.minRedeemPoints', type: 'number' },
      { path: 'loyalty.maxRedeemPercent', type: 'number' },
      { path: 'referral.enabled', type: 'bool' },
      { path: 'referral.referrerPoints', type: 'number' },
    ],
  },
  {
    id: 'notifications',
    fields: [
      { path: 'notifications.reminder24h', type: 'bool' },
      { path: 'notifications.reminder1h', type: 'bool' },
      { path: 'notifications.channels.sms', type: 'bool' },
      { path: 'notifications.channels.email', type: 'bool' },
      { path: 'notifications.channels.whatsapp', type: 'bool' },
      { path: 'notifications.channels.telegram', type: 'bool' },
      { path: 'notifications.channels.push', type: 'bool' },
      { path: 'notifications.adminEmail', type: 'text' },
    ],
  },
  {
    id: 'analytics',
    fields: [
      { path: 'analytics.firstParty', type: 'bool' },
      { path: 'analytics.ga4MeasurementId', type: 'text' },
      { path: 'analytics.metaPixelId', type: 'text' },
      { path: 'site.demoMode', type: 'bool' },
      { path: 'site.showReviews', type: 'bool' },
      { path: 'site.showInstructors', type: 'bool' },
    ],
  },
];

function get(o: unknown, path: string): unknown {
  return path.split('.').reduce((a: unknown, k) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[k] : undefined), o);
}

function set<T>(o: T, path: string, v: unknown): T {
  const keys = path.split('.');
  const copy = structuredClone(o) as Record<string, unknown>;
  let cur = copy;
  for (const k of keys.slice(0, -1)) cur = cur[k] as Record<string, unknown>;
  cur[keys.at(-1)!] = v;
  return copy as T;
}

export function SettingsForm({ initial }: { initial: BusinessSettings }) {
  const t = useTranslations('admin.settingsPage');
  const to = useTranslations('admin.options');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  const label = (p: string) => (t.has(`f.${p}`) ? t(`f.${p}`) : p);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveSettingsAction(s);
          if (!r.ok) return void toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
          toast.success(tc('saved'));
          router.refresh();
        });
      }}
      className="grid gap-6"
    >
      {SECTIONS.map((sec) => (
        <section key={sec.id} id={sec.id} className="scroll-mt-20 rounded-lg border border-border bg-background">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">{t(`sections.${sec.id}`)}</h2>
            {t.has(`sectionHints.${sec.id}`) && <p className="mt-0.5 text-xs text-muted-foreground">{t(`sectionHints.${sec.id}`)}</p>}
          </div>
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {sec.fields.map((f) => {
              const v = get(s, f.path);
              const id = `s-${f.path}`;
              const hint = t.has(`h.${f.path}`) ? t(`h.${f.path}`) : undefined;
              if (f.type === 'bool')
                return (
                  <div key={f.path} className="grid gap-1">
                    <Checkbox checked={!!v} onChange={(e) => setS(set(s, f.path, e.target.checked))} label={label(f.path)} className="pt-2" />
                    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
                  </div>
                );
              if (f.type === 'i18n') {
                const val = (v ?? {}) as Record<string, string>;
                return (
                  <Field key={f.path} label={label(f.path)} className="sm:col-span-2 xl:col-span-3" hint={hint}>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(['ka', 'en', 'ru'] as const).map((l) => (
                        <Input key={l} value={val[l] ?? ''} onChange={(e) => setS(set(s, f.path, { ...val, [l]: e.target.value }))} placeholder={l.toUpperCase()} lang={l} aria-label={`${label(f.path)} ${l}`} />
                      ))}
                    </div>
                  </Field>
                );
              }
              return (
                <Field key={f.path} label={label(f.path)} htmlFor={id} hint={hint}>
                  {f.type === 'select' ? (
                    <Select id={id} value={String(v)} onChange={(e) => setS(set(s, f.path, f.path === 'booking.slotIntervalMinutes' ? Number(e.target.value) : e.target.value))}>
                      {f.options!.map((o) => (
                        <option key={o} value={o}>
                          {to.has(o) ? to(o) : o}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      id={id}
                      type={f.type === 'number' ? 'number' : f.type === 'color' ? 'color' : f.type === 'time' ? 'time' : 'text'}
                      value={String(v ?? '')}
                      onChange={(e) => setS(set(s, f.path, f.type === 'number' ? Number(e.target.value) : e.target.value))}
                      className={f.type === 'color' ? 'h-10 w-20 p-1' : undefined}
                    />
                  )}
                </Field>
              );
            })}
          </div>
        </section>
      ))}
      <div className="sticky bottom-20 z-10 flex justify-end lg:bottom-4">
        <Button type="submit" size="lg" disabled={pending} className="shadow-lg">
          {pending ? tc('saving') : t('saveAll')}
        </Button>
      </div>
    </form>
  );
}

export function BrandImageUpload({ kind, url }: { kind: 'logo' | 'hero'; url: string | null }) {
  const t = useTranslations('admin.settingsPage');
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-3">
      <div className="flex h-28 items-center justify-center overflow-hidden rounded-md border border-dashed border-border-strong bg-surface">{url ? <img src={url} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-muted-foreground">{t('noImage')}</span>}</div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => {
            const r = await uploadBrandImageAction(kind, fd);
            if (!r.ok) return void toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
            toast.success(tc('saved'));
            router.refresh();
          });
        }}
      >
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5" aria-label={t(kind)} />
        <Button size="sm" type="submit" disabled={pending}>
          {t('upload')}
        </Button>
        {url && (
          <Button size="sm" type="button" variant="ghost" disabled={pending} onClick={() => start(async () => { await clearBrandImageAction(kind); router.refresh(); })}>
            {t('remove')}
          </Button>
        )}
      </form>
    </div>
  );
}
