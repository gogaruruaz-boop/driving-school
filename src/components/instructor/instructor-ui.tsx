'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CalendarDays, CarFront, ClipboardList, Play, Plane, Square, UserCheck, UserX, Users } from 'lucide-react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/input';
import { cancelTimeOffAction, lessonStatusAction, reportIssueAction, requestTimeOffAction, saveFeedbackAction, saveMockExamAction } from '@/app/[locale]/instructor/actions';
import { t18n, type I18nText } from '@/lib/i18n-text';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';
import { useNow } from '@/lib/use-now';

const NAV = [
  { href: '/instructor', key: 'today', Icon: ClipboardList },
  { href: '/instructor/schedule', key: 'schedule', Icon: CalendarDays },
  { href: '/instructor/students', key: 'students', Icon: Users },
  { href: '/instructor/availability', key: 'availability', Icon: Plane },
  { href: '/instructor/vehicles', key: 'vehicles', Icon: CarFront },
] as const;

export function InstructorNav() {
  const t = useTranslations('instructorPortal.nav');
  const pathname = usePathname();
  const active = (h: string) => (h === '/instructor' ? pathname === h || pathname.startsWith('/instructor/lessons') : pathname.startsWith(h));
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
  const tv = useTranslations('validation');
  const router = useRouter();
  const [pending, start] = useTransition();
  return {
    pending,
    run: (fn: () => Promise<{ ok: boolean; error?: string; data?: unknown }>, okMsg?: string, after?: () => void) =>
      start(async () => {
        const r = await fn();
        if (!r.ok) {
          toast.error(r.error === 'validation' ? tv('invalid') : te.has(r.error!) ? te(r.error!) : te('unexpected'));
          return;
        }
        if (okMsg) toast.success(okMsg);
        after?.();
        router.refresh();
      }),
  };
}

/** Attendance controls. The server enforces timing rules (e.g. no "complete" before the lesson starts). */
export function LessonStatusButtons({ id, status, checkedIn, startsAt }: { id: string; status: string; checkedIn: boolean; startsAt: string }) {
  const t = useTranslations('instructorPortal.lesson');
  const tc = useTranslations('common');
  const { pending, run } = useRun();
  const now = useNow();
  const started = new Date(startsAt).getTime() <= now;
  const open = ['pending', 'confirmed'].includes(status);
  return (
    <div className="flex flex-wrap gap-2">
      {open && !checkedIn && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => lessonStatusAction(id, 'check_in'), t('checkedIn'))}>
          <UserCheck />
          {t('checkIn')}
        </Button>
      )}
      {open && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => lessonStatusAction(id, 'start'), t('started'))}>
          <Play />
          {t('start')}
        </Button>
      )}
      {(status === 'in_progress' || (open && started)) && (
        <Button size="sm" variant="brand" disabled={pending} onClick={() => run(() => lessonStatusAction(id, 'complete'), t('completed'))}>
          <Square />
          {t('complete')}
        </Button>
      )}
      {open && started && (
        <ConfirmButton
          trigger={
            <Button size="sm" variant="destructive-outline" disabled={pending}>
              <UserX />
              {t('noShow')}
            </Button>
          }
          title={t('noShowTitle')}
          description={t('noShowText')}
          confirmLabel={t('noShow')}
          cancelLabel={tc('back')}
          onConfirm={() => run(() => lessonStatusAction(id, 'no_show'), t('markedNoShow'))}
        />
      )}
    </div>
  );
}

type Readiness = 'not_ready' | 'developing' | 'nearly_ready' | 'ready';

export function FeedbackForm({
  bookingId,
  skills,
  initial,
}: {
  bookingId: string;
  skills: { key: string; name: I18nText }[];
  initial: { summary: string; strengths: string; improvements: string; nextTopics: string; readiness: Readiness | ''; visibleToStudent: boolean; levels: Record<string, number> };
}) {
  const t = useTranslations('instructorPortal.feedback');
  const tr = useTranslations('instructorPortal.readiness');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const [f, setF] = useState(initial);
  const { pending, run } = useRun();
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveFeedbackAction({
              bookingId,
              summary: f.summary,
              strengths: f.strengths,
              improvements: f.improvements,
              nextTopics: f.nextTopics,
              readiness: f.readiness || null,
              visibleToStudent: f.visibleToStudent,
              skills: Object.entries(f.levels)
                .filter(([, level]) => level > 0)
                .map(([key, level]) => ({ key, level, note: '' })),
            }),
          tc('saved'),
        );
      }}
    >
      <Field label={t('summary')} htmlFor="fb-s">
        <Textarea id="fb-s" rows={3} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} maxLength={2000} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('strengths')} htmlFor="fb-st">
          <Textarea id="fb-st" rows={3} value={f.strengths} onChange={(e) => setF({ ...f, strengths: e.target.value })} maxLength={2000} />
        </Field>
        <Field label={t('improvements')} htmlFor="fb-im">
          <Textarea id="fb-im" rows={3} value={f.improvements} onChange={(e) => setF({ ...f, improvements: e.target.value })} maxLength={2000} />
        </Field>
      </div>
      <Field label={t('nextTopics')} htmlFor="fb-n">
        <Input id="fb-n" value={f.nextTopics} onChange={(e) => setF({ ...f, nextTopics: e.target.value })} maxLength={1000} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t('skills')}</legend>
        <p className="mb-3 text-xs text-muted-foreground">{t('skillsHint')}</p>
        <ul className="grid gap-2">
          {skills.map((s) => (
            <li key={s.key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
              <span className="text-sm">{t18n(s.name, locale)}</span>
              <div role="radiogroup" aria-label={t18n(s.name, locale)} className="flex gap-1">
                {[0, 1, 2, 3, 4, 5].map((lvl) => {
                  const on = (f.levels[s.key] ?? 0) === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={lvl === 0 ? t('notAssessed') : t('level', { level: lvl })}
                      onClick={() => setF({ ...f, levels: { ...f.levels, [s.key]: lvl } })}
                      className={cn('h-8 min-w-8 rounded-md border px-2 text-xs tabular-nums', on ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:border-foreground/40')}
                    >
                      {lvl === 0 ? '–' : lvl}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('readiness')} htmlFor="fb-r">
          <Select id="fb-r" value={f.readiness} onChange={(e) => setF({ ...f, readiness: e.target.value as Readiness | '' })}>
            <option value="">—</option>
            {(['not_ready', 'developing', 'nearly_ready', 'ready'] as const).map((r) => (
              <option key={r} value={r}>
                {tr(r)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="self-end pb-2">
          <Checkbox checked={f.visibleToStudent} onChange={(e) => setF({ ...f, visibleToStudent: e.target.checked })} label={t('visible')} />
        </div>
      </div>
      <Button type="submit" variant="brand" className="w-fit" disabled={pending}>
        {t('save')}
      </Button>
    </form>
  );
}

type Severity = 'minor' | 'major' | 'critical';

export function MockExamForm({
  bookingId,
  criteria,
  initial,
}: {
  bookingId: string;
  criteria: { key: string; name: I18nText; category: string; severity: Severity }[];
  initial: { durationMinutes: string; outcome: 'ready' | 'needs_practice' | 'not_ready'; comment: string; recommendedLessons: string; recommendedTopics: string; counts: Record<string, number> };
}) {
  const t = useTranslations('instructorPortal.exam');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const [f, setF] = useState(initial);
  const { pending, run } = useRun();
  const totals = { minor: 0, major: 0, critical: 0 } as Record<Severity, number>;
  for (const c of criteria) totals[c.severity] += f.counts[c.key] ?? 0;
  const bump = (key: string, d: number) => setF({ ...f, counts: { ...f.counts, [key]: Math.max(0, Math.min(50, (f.counts[key] ?? 0) + d)) } });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveMockExamAction({
              bookingId,
              durationMinutes: f.durationMinutes ? Number(f.durationMinutes) : null,
              outcome: f.outcome,
              comment: f.comment,
              recommendedLessons: Number(f.recommendedLessons || 0),
              recommendedTopics: f.recommendedTopics,
              mistakes: Object.entries(f.counts)
                .filter(([, n]) => n > 0)
                .map(([key, count]) => ({ key, count, note: '' })),
            }),
          tc('saved'),
        );
      }}
    >
      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        {(['minor', 'major', 'critical'] as const).map((s) => (
          <div key={s} className="rounded-md border border-border px-3 py-2">
            <div className="text-xs text-muted-foreground">{t(`severity.${s}`)}</div>
            <div className="text-lg font-semibold tabular-nums">{totals[s]}</div>
          </div>
        ))}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t('mistakes')}</legend>
        <ul className="grid gap-2">
          {criteria.map((c) => {
            const n = f.counts[c.key] ?? 0;
            const name = t18n(c.name, locale);
            return (
              <li key={c.key} className={cn('flex items-center justify-between gap-3 rounded-md border px-3 py-2', n ? 'border-foreground/40' : 'border-border')}>
                <span className="text-sm">
                  {name}
                  <span className="ml-2 text-xs text-muted-foreground">{t(`severity.${c.severity}`)}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Button type="button" size="icon-sm" variant="outline" aria-label={t('decrease', { name })} disabled={!n} onClick={() => bump(c.key, -1)}>
                    −
                  </Button>
                  <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">
                    {n}
                  </span>
                  <Button type="button" size="icon-sm" variant="outline" aria-label={t('increase', { name })} onClick={() => bump(c.key, 1)}>
                    +
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('outcome')} htmlFor="ex-o">
          <Select id="ex-o" value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value as typeof f.outcome })}>
            {(['ready', 'needs_practice', 'not_ready'] as const).map((o) => (
              <option key={o} value={o}>
                {t(`outcomes.${o}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('duration')} htmlFor="ex-d">
          <Input id="ex-d" type="number" inputMode="numeric" min={5} max={300} value={f.durationMinutes} onChange={(e) => setF({ ...f, durationMinutes: e.target.value })} />
        </Field>
        <Field label={t('recommendedLessons')} htmlFor="ex-r">
          <Input id="ex-r" type="number" inputMode="numeric" min={0} max={50} value={f.recommendedLessons} onChange={(e) => setF({ ...f, recommendedLessons: e.target.value })} />
        </Field>
      </div>
      <Field label={t('recommendedTopics')} htmlFor="ex-t">
        <Input id="ex-t" value={f.recommendedTopics} onChange={(e) => setF({ ...f, recommendedTopics: e.target.value })} maxLength={1000} />
      </Field>
      <Field label={t('comment')} htmlFor="ex-c">
        <Textarea id="ex-c" rows={3} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} maxLength={2000} />
      </Field>
      <p className="text-xs text-muted-foreground">{t('disclaimer')}</p>
      <Button type="submit" variant="brand" className="w-fit" disabled={pending}>
        {t('save')}
      </Button>
    </form>
  );
}

const CATEGORIES = ['body', 'tyres', 'brakes', 'engine', 'lights', 'interior', 'cleanliness', 'fuel', 'other'] as const;

export function IssueReportForm({ vehicles, defaultVehicleId, bookingId }: { vehicles: { id: string; label: string }[]; defaultVehicleId?: string; bookingId?: string }) {
  const t = useTranslations('instructorPortal.issue');
  const empty = { vehicleId: defaultVehicleId ?? vehicles[0]?.id ?? '', severity: 'minor' as 'info' | 'minor' | 'major' | 'critical', category: 'other' as (typeof CATEGORIES)[number], description: '', mileageKm: '' };
  const [f, setF] = useState(empty);
  const { pending, run } = useRun();
  if (!vehicles.length) return <p className="text-sm text-muted-foreground">{t('noVehicles')}</p>;
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => reportIssueAction({ ...f, bookingId: bookingId ?? '' }), t('sent'), () => setF(empty));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('vehicle')} htmlFor="is-v">
          <Select id="is-v" value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value })} disabled={!!bookingId}>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('category')} htmlFor="is-c">
          <Select id="is-c" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as typeof f.category })}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`categories.${c}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('severity')} htmlFor="is-s">
          <Select id="is-s" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value as typeof f.severity })}>
            {(['info', 'minor', 'major', 'critical'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`severities.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t('description')} htmlFor="is-d" required>
        <Textarea id="is-d" rows={3} required minLength={3} maxLength={2000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      <Field label={t('mileage')} htmlFor="is-m">
        <Input id="is-m" type="number" inputMode="numeric" min={0} className="max-w-48" value={f.mileageKm} onChange={(e) => setF({ ...f, mileageKm: e.target.value })} />
      </Field>
      <Button type="submit" variant="outline" className="w-fit" disabled={pending || f.description.trim().length < 3}>
        {t('submit')}
      </Button>
    </form>
  );
}

export function TimeOffForm({ today }: { today: string }) {
  const t = useTranslations('instructorPortal.timeOff');
  const empty = { from: today, to: today, kind: 'vacation' as 'vacation' | 'sick_leave' | 'unavailable' | 'other', reason: '' };
  const [f, setF] = useState(empty);
  const { pending, run } = useRun();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => requestTimeOffAction(f), t('requested'), () => setF(empty));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('from')} htmlFor="to-f">
          <Input id="to-f" type="date" min={today} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: e.target.value > f.to ? e.target.value : f.to })} required />
        </Field>
        <Field label={t('to')} htmlFor="to-t">
          <Input id="to-t" type="date" min={f.from} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} required />
        </Field>
        <Field label={t('kind')} htmlFor="to-k">
          <Select id="to-k" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })}>
            {(['vacation', 'sick_leave', 'unavailable', 'other'] as const).map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t('reason')} htmlFor="to-r">
        <Input id="to-r" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} maxLength={500} />
      </Field>
      <p className="text-xs text-muted-foreground">{t('hint')}</p>
      <Button type="submit" variant="brand" className="w-fit" disabled={pending}>
        {t('submit')}
      </Button>
    </form>
  );
}

export function CancelTimeOffButton({ id }: { id: string }) {
  const t = useTranslations('instructorPortal.timeOff');
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => cancelTimeOffAction(id), t('withdrawn'))}>
      {t('withdraw')}
    </Button>
  );
}
