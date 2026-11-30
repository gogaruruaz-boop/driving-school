'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Lock, Plus, Search, TriangleAlert } from 'lucide-react';
import { Link, useRouter, usePathname } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { STATUS_COLOR_CLASS, displayStatus } from '@/components/booking/status-badge';
import { staffRescheduleAction } from '@/app/[locale]/admin/bookings/actions';
import { createExceptionAction } from '@/app/[locale]/admin/calendar/actions';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { addDays, daysInMonth, formatDate, formatMonth, formatTime, formatWeekday, isoWeekday, localToUtc, timeToMinutes, toLocalDate, toLocalTime } from '@/lib/time';
import type { CalendarBlock, CalendarEvent } from '@/server/admin/calendar';
import type { Locale } from '@/lib/locales';

type Group = 'vehicle' | 'instructor' | 'location';
type View = 'day' | 'week' | 'month';
type Res = { id: string; label: string; color: string };

const HOUR_W = 88;
const ROW_H = 60;
const WEEK_HOUR_H = 52;
const SNAP = 15;

function minutesOf(iso: string) {
  return timeToMinutes(toLocalTime(Date.parse(iso)));
}

export function MasterCalendar({
  view,
  date,
  group,
  resourceFilter,
  includeCancelled,
  resources,
  events,
  blocks,
  hours,
  canManage,
}: {
  view: View;
  date: string;
  group: Group;
  resourceFilter: string | null;
  includeCancelled: boolean;
  resources: Record<Group, Res[]>;
  events: CalendarEvent[];
  blocks: CalendarBlock[];
  hours: { start: number; end: number };
  canManage: boolean;
}) {
  const t = useTranslations('admin.calendar');
  const ts = useTranslations('status');
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [pending, start] = useTransition();
  const [move, setMove] = useState<{ event: CalendarEvent; start: number; resourceId: string | null } | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);

  function nav(params: Partial<{ view: View; date: string; group: Group; resource: string | null; cancelled: boolean }>) {
    const q = new URLSearchParams({
      view: params.view ?? view,
      date: params.date ?? date,
      group: params.group ?? group,
    });
    const r = params.resource === undefined ? resourceFilter : params.resource;
    if (r) q.set('resource', r);
    if (params.cancelled ?? includeCancelled) q.set('cancelled', '1');
    router.push(`${pathname}?${q.toString()}`);
  }

  function step(dir: -1 | 1) {
    if (view === 'day') nav({ date: addDays(date, dir) });
    else if (view === 'week') nav({ date: addDays(date, 7 * dir) });
    else {
      const [y, m] = date.split('-').map(Number);
      const d = new Date(Date.UTC(y, m - 1 + dir, 1));
      nav({ date: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01` });
    }
  }

  const q = query.trim().toLowerCase();
  const matches = (e: CalendarEvent) => !q || e.reference.toLowerCase().includes(q) || (e.studentName ?? '').toLowerCase().includes(q);
  const resKey = (e: CalendarEvent) => (group === 'vehicle' ? e.vehicleId : group === 'instructor' ? e.instructorId : e.locationId);
  const rows = resources[group].filter((r) => !resourceFilter || r.id === resourceFilter);

  function confirmMove() {
    if (!move) return;
    start(async () => {
      const res = await staffRescheduleAction({
        bookingId: move.event.id,
        start: new Date(move.start).toISOString(),
        vehicleId: group === 'vehicle' ? move.resourceId : null,
        instructorId: group === 'instructor' ? move.resourceId : null,
      });
      if (!res.ok) toast.error(te.has(res.error) ? te(res.error) : te('unexpected'));
      else toast.success(t('moved'));
      setMove(null);
      router.refresh();
    });
  }

  const legend = ['pending', 'confirmed', 'paid', 'in_progress', 'completed', 'no_show', 'cancelled', 'hold'];

  return (
    <div className="grid min-w-0 gap-4 *:min-w-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => step(-1)} aria-label={tc('previous')}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => nav({ date: toLocalDate(Date.now()) })}>
            {t('today')}
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => step(1)} aria-label={tc('next')}>
            <ChevronRight />
          </Button>
        </div>
        <input type="date" value={date} onChange={(e) => e.target.value && nav({ date: e.target.value })} className="h-8 rounded-md border border-input bg-background px-2 text-sm" aria-label={tc('date')} />
        <p className="text-[15px] font-semibold capitalize">
          {view === 'month' ? formatMonth(date, locale) : view === 'week' ? `${formatDate(weekStart(date), locale, 'short')} – ${formatDate(addDays(weekStart(date), 6), locale, 'short')}` : formatDate(date, locale, 'long')}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border p-0.5" role="group" aria-label={t('view')}>
            {(['day', 'week', 'month'] as View[]).map((v) => (
              <button key={v} type="button" onClick={() => nav({ view: v })} aria-pressed={view === v} className={cn('h-7 rounded-sm px-2.5 text-xs font-medium', view === v ? 'bg-graphite text-white' : 'text-muted-foreground hover:text-foreground')}>
                {t(`views.${v}`)}
              </button>
            ))}
          </div>
          <Select value={group} onChange={(e) => nav({ group: e.target.value as Group, resource: null })} className="h-8 w-auto py-0 text-sm" aria-label={t('groupBy')}>
            <option value="vehicle">{t('groups.vehicle')}</option>
            <option value="instructor">{t('groups.instructor')}</option>
            <option value="location">{t('groups.location')}</option>
          </Select>
          <Select value={resourceFilter ?? ''} onChange={(e) => nav({ resource: e.target.value || null })} className="h-8 w-auto py-0 text-sm" aria-label={t('resource')}>
            <option value="">{t('allResources')}</option>
            {resources[group].map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search')} className="h-8 w-56 max-w-full rounded-md border border-input bg-background pr-2 pl-8 text-sm" aria-label={t('search')} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includeCancelled} onChange={(e) => nav({ cancelled: e.target.checked })} className="size-4 accent-[var(--brand)]" />
          {t('showCancelled')}
        </label>
        {canManage && (
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setBlockOpen(true)}>
              <Lock />
              {t('blockTime')}
            </Button>
            <Button asChild variant="brand" size="sm">
              <Link href={`/admin/bookings/new?date=${date}`}>
                <Plus />
                {t('newBooking')}
              </Link>
            </Button>
          </div>
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={t('legend')}>
        {legend.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className={cn('size-2.5 rounded-sm', STATUS_COLOR_CLASS[s])} aria-hidden /> {ts(s)}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="stripes size-2.5 rounded-sm bg-status-maintenance/40" aria-hidden /> {ts('maintenance')} / {ts('unavailable')}
        </li>
      </ul>

      {view === 'day' && (
        <DayTimeline
          date={date}
          rows={rows}
          events={events.filter((e) => toLocalDate(Date.parse(e.start)) === date)}
          blocks={blocks}
          group={group}
          hours={hours}
          resKey={resKey}
          matches={matches}
          canManage={canManage}
          locale={locale}
          onMove={(event, startMs, resourceId) => setMove({ event, start: startMs, resourceId })}
          onOpen={(e) => router.push(`/admin/bookings/${e.id}`)}
          onCreate={(time, resourceId) => router.push(`/admin/bookings/new?date=${date}&time=${time}${resourceId && group !== 'location' ? `&${group}=${resourceId}` : ''}`)}
          labels={{ maintenance: ts('maintenance'), unavailable: ts('unavailable'), attention: t('attention') }}
        />
      )}
      {view === 'week' && (
        <WeekGrid
          date={weekStart(date)}
          events={events.filter((e) => !resourceFilter || resKey(e) === resourceFilter)}
          lanes={rows}
          resKey={resKey}
          hours={hours}
          matches={matches}
          canManage={canManage}
          locale={locale}
          onMove={(event, startMs) => setMove({ event, start: startMs, resourceId: null })}
          onOpen={(e) => router.push(`/admin/bookings/${e.id}`)}
          onDay={(d) => nav({ view: 'day', date: d })}
        />
      )}
      {view === 'month' && <MonthGrid date={date} events={events.filter((e) => (!resourceFilter || resKey(e) === resourceFilter) && matches(e))} locale={locale} onDay={(d) => nav({ view: 'day', date: d })} moreLabel={(n) => t('more', { count: n })} />}

      <Dialog open={!!move} onOpenChange={(o) => !o && setMove(null)}>
        <DialogContent title={t('moveTitle')} description={t('moveText')} closeLabel={tc('close')}>
          {move && (
            <div className="grid gap-4 text-sm">
              <p>
                <span className="font-mono">{move.event.reference}</span> · {move.event.studentName}
              </p>
              <p>
                {formatDate(move.event.start, locale, 'medium')} {formatTime(move.event.start, locale)} → <strong>{formatDate(move.start, locale, 'medium')} {formatTime(move.start, locale)}</strong>
                {move.resourceId && move.resourceId !== resKey(move.event) && (
                  <>
                    {' '}
                    · <strong>{rows.find((r) => r.id === move.resourceId)?.label}</strong>
                  </>
                )}
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setMove(null)}>
                  {tc('cancel')}
                </Button>
                <Button onClick={confirmMove} disabled={pending}>
                  {t('confirmMove')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {canManage && <BlockTimeDialog open={blockOpen} onOpenChange={setBlockOpen} resources={resources} date={date} />}
    </div>
  );
}

function weekStart(date: string) {
  return addDays(date, -(isoWeekday(date) - 1));
}

function DayTimeline({
  date,
  rows,
  events,
  blocks,
  group,
  hours,
  resKey,
  matches,
  canManage,
  locale,
  onMove,
  onOpen,
  onCreate,
  labels,
}: {
  date: string;
  rows: Res[];
  events: CalendarEvent[];
  blocks: CalendarBlock[];
  group: Group;
  hours: { start: number; end: number };
  resKey: (e: CalendarEvent) => string;
  matches: (e: CalendarEvent) => boolean;
  canManage: boolean;
  locale: Locale;
  onMove: (e: CalendarEvent, start: number, resourceId: string) => void;
  onOpen: (e: CalendarEvent) => void;
  onCreate: (time: string, resourceId: string | null) => void;
  labels: { maintenance: string; unavailable: string; attention: string };
}) {
  const dayStart = hours.start * 60;
  const totalW = (hours.end - hours.start) * HOUR_W;
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const [ghost, setGhost] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const dayFrom = localToUtc(date, '00:00');
  const dayTo = localToUtc(addDays(date, 1), '00:00');
  const now = useNow();
  const nowMin = toLocalDate(now) === date ? timeToMinutes(toLocalTime(now)) : null;

  const xFor = (iso: string) => ((Math.max(minutesOf(iso), dayStart) - dayStart) / 60) * HOUR_W;

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <div style={{ width: totalW + 180 }} className="relative">
        <div className="sticky top-0 z-10 flex border-b border-border bg-background">
          <div className="sticky left-0 z-20 w-[180px] shrink-0 border-r border-border bg-background" />
          {Array.from({ length: hours.end - hours.start }, (_, i) => (
            <div key={i} style={{ width: HOUR_W }} className="shrink-0 border-r border-border/60 px-1.5 py-2 text-[11px] text-muted-foreground tabular">
              {String(hours.start + i).padStart(2, '0')}:00
            </div>
          ))}
        </div>
        {rows.map((r, rowIdx) => {
          const rowEvents = events.filter((e) => resKey(e) === r.id);
          const rowBlocks = blocks.filter(
            (b) => (b.resourceType === group && b.resourceId === r.id) || b.resourceType === 'business',
          ).filter((b) => Date.parse(b.start) < dayTo && Date.parse(b.end) > dayFrom);
          return (
            <div key={r.id} className="relative flex border-b border-border last:border-b-0" style={{ height: ROW_H }}>
              <div className="sticky left-0 z-10 flex w-[180px] shrink-0 items-center gap-2 border-r border-border bg-background px-3 text-sm">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden />
                <span className="truncate font-medium">{r.label}</span>
              </div>
              <div
                className="relative"
                style={{ width: totalW }}
                onDoubleClick={(e) => {
                  if (!canManage) return;
                  const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                  const min = dayStart + Math.floor(((e.clientX - rect.left) / HOUR_W) * 60 / 30) * 30;
                  onCreate(`${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, group === 'location' ? null : r.id);
                }}
              >
                {Array.from({ length: hours.end - hours.start }, (_, i) => (
                  <div key={i} className="absolute inset-y-0 border-r border-border/50" style={{ left: (i + 1) * HOUR_W }} aria-hidden />
                ))}
                {nowMin !== null && nowMin >= dayStart && nowMin <= hours.end * 60 && <div className="absolute inset-y-0 z-[5] w-px bg-danger/70" style={{ left: ((nowMin - dayStart) / 60) * HOUR_W }} aria-hidden />}
                {rowBlocks.map((b) => {
                  const s = Math.max(Date.parse(b.start), dayFrom);
                  const e = Math.min(Date.parse(b.end), dayTo);
                  const left = xFor(new Date(s).toISOString());
                  const right = Math.min(totalW, ((Math.min(timeToMinutes(toLocalTime(e)) || 24 * 60, hours.end * 60) - dayStart) / 60) * HOUR_W);
                  return (
                    <div
                      key={b.id}
                      title={b.reason ?? undefined}
                      className={cn('stripes absolute inset-y-1 flex items-center overflow-hidden rounded-sm border border-status-maintenance/30 bg-status-maintenance/15 px-2 text-[11px] text-muted-foreground', b.status === 'requested' && 'border-dashed')}
                      style={{ left, width: Math.max(8, right - left) }}
                    >
                      <span className="truncate">{b.kind === 'maintenance' ? labels.maintenance : labels.unavailable}{b.reason ? ` · ${b.reason}` : ''}</span>
                    </div>
                  );
                })}
                {rowEvents.map((e) => {
                  const left = xFor(e.start);
                  const width = ((minutesOf(e.end) - Math.max(minutesOf(e.start), dayStart)) / 60) * HOUR_W;
                  const draggable = canManage && ['pending', 'confirmed'].includes(e.status);
                  const g = ghost?.id === e.id ? ghost : null;
                  const st = displayStatus(e.status, e.paymentStatus);
                  return (
                    <button
                      key={e.id}
                      type="button"
                      className={cn(
                        'absolute inset-y-1.5 z-[6] flex min-w-0 flex-col justify-center overflow-hidden rounded-sm border border-border bg-background pr-1.5 pl-2.5 text-left text-[11px] leading-tight shadow-xs transition-shadow hover:shadow-md',
                        !matches(e) && 'opacity-30',
                        e.status === 'cancelled' && 'line-through opacity-60',
                        draggable && 'cursor-grab active:cursor-grabbing',
                        g && 'z-20 shadow-lg ring-2 ring-[var(--brand)]',
                      )}
                      style={{ left, width: Math.max(28, width - 2), transform: g ? `translate(${g.dx}px, ${g.dy}px)` : undefined, touchAction: draggable ? 'none' : undefined }}
                      onPointerDown={(ev) => {
                        if (!draggable) return;
                        (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
                        drag.current = { id: e.id, x: ev.clientX, y: ev.clientY, moved: false };
                      }}
                      onPointerMove={(ev) => {
                        const d = drag.current;
                        if (!d || d.id !== e.id) return;
                        const dx = ev.clientX - d.x;
                        const dy = ev.clientY - d.y;
                        if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
                        if (!d.moved) return;
                        const snapPx = (HOUR_W / 60) * SNAP;
                        setGhost({ id: e.id, dx: Math.round(dx / snapPx) * snapPx, dy: Math.max(-rowIdx, Math.min(rows.length - 1 - rowIdx, Math.round(dy / ROW_H))) * ROW_H });
                      }}
                      onPointerUp={(ev) => {
                        const d = drag.current;
                        drag.current = null;
                        if (!d || !d.moved) {
                          setGhost(null);
                          if (!d) return;
                          onOpen(e);
                          return;
                        }
                        const snapPx = (HOUR_W / 60) * SNAP;
                        const deltaMin = Math.round((ev.clientX - d.x) / snapPx) * SNAP;
                        const rowDelta = Math.max(-rowIdx, Math.min(rows.length - 1 - rowIdx, Math.round((ev.clientY - d.y) / ROW_H)));
                        setGhost(null);
                        if (deltaMin === 0 && rowDelta === 0) return;
                        onMove(e, Date.parse(e.start) + deltaMin * 60_000, rows[rowIdx + rowDelta].id);
                      }}
                      onClick={(ev) => {
                        if (!draggable) {
                          ev.preventDefault();
                          onOpen(e);
                        }
                      }}
                      onKeyDown={(ev) => ev.key === 'Enter' && onOpen(e)}
                      aria-label={`${e.reference} ${formatTime(e.start, locale)}`}
                    >
                      <span className={cn('absolute inset-y-0 left-0 w-1', STATUS_COLOR_CLASS[st])} aria-hidden />
                      <span className="flex items-center gap-1 font-medium tabular">
                        {formatTime(e.start, locale)}
                        {e.needsAttention && <TriangleAlert className="size-3 text-warning" aria-label={labels.attention} />}
                      </span>
                      <span className="truncate">{e.studentName ?? e.reference}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekGrid({
  date,
  events,
  lanes,
  resKey,
  hours,
  matches,
  canManage,
  locale,
  onMove,
  onOpen,
  onDay,
}: {
  date: string;
  events: CalendarEvent[];
  lanes: Res[];
  resKey: (e: CalendarEvent) => string;
  hours: { start: number; end: number };
  matches: (e: CalendarEvent) => boolean;
  canManage: boolean;
  locale: Locale;
  onMove: (e: CalendarEvent, start: number) => void;
  onOpen: (e: CalendarEvent) => void;
  onDay: (d: string) => void;
}) {
  const today = toLocalDate(useNow());
  const days = Array.from({ length: 7 }, (_, i) => addDays(date, i));
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; colW: number } | null>(null);
  const [ghost, setGhost] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const laneIndex = useMemo(() => new Map(lanes.map((l, i) => [l.id, i])), [lanes]);
  const laneCount = Math.max(1, lanes.length);
  const height = (hours.end - hours.start) * WEEK_HOUR_H;
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <div className="grid min-w-[880px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
        <div className="border-b border-border" />
        {days.map((d) => (
          <button key={d} type="button" onClick={() => onDay(d)} className={cn('border-b border-l border-border px-2 py-2 text-left text-xs hover:bg-surface', d === today && 'bg-brand-soft')}>
            <span className="block text-muted-foreground capitalize">{formatWeekday(d, locale)}</span>
            <span className="text-sm font-semibold tabular">{Number(d.slice(8))}</span>
          </button>
        ))}
        <div className="relative" style={{ height }}>
          {Array.from({ length: hours.end - hours.start }, (_, i) => (
            <span key={i} className="absolute right-1.5 text-[11px] text-muted-foreground tabular" style={{ top: i * WEEK_HOUR_H + 2 }}>
              {String(hours.start + i).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {days.map((d) => (
          <div key={d} className="relative border-l border-border" style={{ height }} data-col>
            {Array.from({ length: hours.end - hours.start }, (_, i) => (
              <div key={i} className="absolute inset-x-0 border-t border-border/50" style={{ top: i * WEEK_HOUR_H }} aria-hidden />
            ))}
            {events
              .filter((e) => toLocalDate(Date.parse(e.start)) === d)
              .map((e) => {
                const top = ((minutesOf(e.start) - hours.start * 60) / 60) * WEEK_HOUR_H;
                const h = ((minutesOf(e.end) - minutesOf(e.start)) / 60) * WEEK_HOUR_H;
                const lane = laneIndex.get(resKey(e)) ?? 0;
                const st = displayStatus(e.status, e.paymentStatus);
                const draggable = canManage && ['pending', 'confirmed'].includes(e.status);
                const g = ghost?.id === e.id ? ghost : null;
                return (
                  <button
                    key={e.id}
                    type="button"
                    className={cn('absolute overflow-hidden rounded-sm border border-border bg-background py-0.5 pr-1 pl-2 text-left text-[10.5px] leading-tight shadow-xs hover:z-10 hover:shadow-md', !matches(e) && 'opacity-30', e.status === 'cancelled' && 'line-through opacity-60', draggable && 'cursor-grab', g && 'z-20 ring-2 ring-[var(--brand)]')}
                    style={{ top, height: Math.max(18, h - 2), left: `calc(${(lane / laneCount) * 100}% + 1px)`, width: `calc(${100 / laneCount}% - 2px)`, transform: g ? `translate(${g.dx}px, ${g.dy}px)` : undefined, touchAction: draggable ? 'none' : undefined }}
                    onPointerDown={(ev) => {
                      if (!draggable) return;
                      (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
                      const col = (ev.currentTarget.closest('[data-col]') as HTMLElement).getBoundingClientRect().width;
                      drag.current = { id: e.id, x: ev.clientX, y: ev.clientY, moved: false, colW: col };
                    }}
                    onPointerMove={(ev) => {
                      const dr = drag.current;
                      if (!dr || dr.id !== e.id) return;
                      const dx = ev.clientX - dr.x;
                      const dy = ev.clientY - dr.y;
                      if (Math.abs(dx) + Math.abs(dy) > 4) dr.moved = true;
                      if (!dr.moved) return;
                      const snapY = (WEEK_HOUR_H / 60) * SNAP;
                      setGhost({ id: e.id, dx: Math.round(dx / dr.colW) * dr.colW, dy: Math.round(dy / snapY) * snapY });
                    }}
                    onPointerUp={(ev) => {
                      const dr = drag.current;
                      drag.current = null;
                      setGhost(null);
                      if (!dr) return;
                      if (!dr.moved) {
                        onOpen(e);
                        return;
                      }
                      const dayDelta = Math.round((ev.clientX - dr.x) / dr.colW);
                      const minDelta = Math.round((ev.clientY - dr.y) / ((WEEK_HOUR_H / 60) * SNAP)) * SNAP;
                      if (!dayDelta && !minDelta) return;
                      onMove(e, Date.parse(e.start) + dayDelta * 86_400_000 + minDelta * 60_000);
                    }}
                    onClick={(ev) => {
                      if (!draggable) {
                        ev.preventDefault();
                        onOpen(e);
                      }
                    }}
                    aria-label={`${e.reference} ${formatTime(e.start, locale)}`}
                  >
                    <span className={cn('absolute inset-y-0 left-0 w-1', STATUS_COLOR_CLASS[st])} aria-hidden />
                    <span className="block font-medium tabular">{formatTime(e.start, locale)}</span>
                    <span className="block truncate">{e.studentName ?? e.reference}</span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthGrid({ date, events, locale, onDay, moreLabel }: { date: string; events: CalendarEvent[]; locale: Locale; onDay: (d: string) => void; moreLabel: (n: number) => string }) {
  const first = `${date.slice(0, 7)}-01`;
  const lead = isoWeekday(first) - 1;
  const total = daysInMonth(first);
  const today = toLocalDate(useNow());
  const cells = Array.from({ length: Math.ceil((lead + total) / 7) * 7 }, (_, i) => (i < lead || i >= lead + total ? null : addDays(first, i - lead)));
  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const d = toLocalDate(Date.parse(e.start));
    byDay.set(d, [...(byDay.get(d) ?? []), e]);
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <div className="grid min-w-[700px] grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="border-b border-border px-2 py-1.5 text-xs text-muted-foreground capitalize">
            {formatWeekday(addDays('2030-01-07', i), locale)}
          </div>
        ))}
        {cells.map((d, i) => {
          const list = d ? (byDay.get(d) ?? []) : [];
          return (
            <div key={i} className={cn('min-h-28 border-b border-l border-border p-1.5 first:border-l-0 [&:nth-child(7n+1)]:border-l-0', !d && 'bg-surface/50')}>
              {d && (
                <button type="button" onClick={() => onDay(d)} className="w-full text-left">
                  <span className={cn('inline-grid size-6 place-items-center rounded-full text-xs tabular', d === today && 'bg-graphite text-white')}>{Number(d.slice(8))}</span>
                  <ul className="mt-1 grid gap-0.5">
                    {list.slice(0, 3).map((e) => (
                      <li key={e.id} className="flex items-center gap-1 truncate text-[11px]">
                        <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_COLOR_CLASS[displayStatus(e.status, e.paymentStatus)])} aria-hidden />
                        <span className="tabular">{formatTime(e.start, locale)}</span>
                        <span className="truncate text-muted-foreground">{e.studentName ?? e.reference}</span>
                      </li>
                    ))}
                    {list.length > 3 && <li className="text-[11px] text-muted-foreground">{moreLabel(list.length - 3)}</li>}
                  </ul>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BlockTimeDialog({ open, onOpenChange, resources, date }: { open: boolean; onOpenChange: (v: boolean) => void; resources: Record<Group, Res[]>; date: string }) {
  const t = useTranslations('admin.calendar');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({ resourceType: 'vehicle' as 'business' | Group, resourceId: '', startDate: date, startTime: '09:00', endDate: date, endTime: '18:00', kind: 'maintenance' as const, reason: '' });
  const list = f.resourceType === 'business' ? [] : resources[f.resourceType];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('blockTime')} description={t('blockText')} closeLabel={tc('close')}>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await createExceptionAction({ ...f, resourceId: f.resourceType === 'business' ? null : f.resourceId || list[0]?.id });
              if (!res.ok) {
                toast.error(te.has(res.error) ? te(res.error) : te('unexpected'));
                return;
              }
              toast.success(res.data.affected ? t('blockedWithConflicts', { count: res.data.affected }) : t('blocked'));
              onOpenChange(false);
              router.refresh();
            });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('resourceType')} htmlFor="bt">
              <Select id="bt" value={f.resourceType} onChange={(e) => setF({ ...f, resourceType: e.target.value as Group, resourceId: '' })}>
                <option value="vehicle">{t('groups.vehicle')}</option>
                <option value="instructor">{t('groups.instructor')}</option>
                <option value="location">{t('groups.location')}</option>
                <option value="business">{t('wholeSchool')}</option>
              </Select>
            </Field>
            <Field label={t('resource')} htmlFor="br">
              <Select id="br" value={f.resourceId} onChange={(e) => setF({ ...f, resourceId: e.target.value })} disabled={f.resourceType === 'business'}>
                {list.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('from')} htmlFor="bsd">
              <Input id="bsd" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
            </Field>
            <Field label={'\u00a0'} htmlFor="bst">
              <Input id="bst" type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} />
            </Field>
            <Field label={t('to')} htmlFor="bed">
              <Input id="bed" type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
            </Field>
            <Field label={'\u00a0'} htmlFor="bet">
              <Input id="bet" type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} />
            </Field>
          </div>
          <Field label={t('kind')} htmlFor="bk">
            <Select id="bk" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'maintenance' })}>
              {['maintenance', 'unavailable', 'holiday', 'vacation', 'sick_leave', 'other'].map((k) => (
                <option key={k} value={k}>
                  {t(`kinds.${k}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('reason')} htmlFor="brs">
            <Input id="brs" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} maxLength={300} />
          </Field>
          <p className="text-xs text-muted-foreground">{t('blockNote')}</p>
          <Button type="submit" disabled={pending}>
            {t('blockTime')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

