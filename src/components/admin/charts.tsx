'use client';

import { SERIES_1, SERIES_2 } from '@/lib/chart-colors';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** Chart tokens (validated: scripts/validate_palette.js — series-1/2 pass CVD & normal-vision checks). */
const GRID = '#ececea';
const AXIS = '#8b8d92';
const TEXT = '#17181a';

const gel = (tetri: number) => Math.round(tetri / 100);
const tick = { fill: AXIS, fontSize: 11 };

function TooltipBox({ active, payload, label, format }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; format: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium" style={{ color: TEXT }}>
        {label}
      </p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 tabular">
          <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-medium" style={{ color: TEXT }}>
            {format(p.value)}
          </span>
        </p>
      ))}
    </div>
  );
}

export function RevenueTrendChart({ data, label, empty }: { data: { day: string; label: string; revenue: number }[]; label: string; empty?: string }) {
  if (empty && data.every((d) => d.revenue === 0)) return <EmptyChart text={empty} className="h-56" />;
  return (
    <div className="h-56 w-full" role="img" aria-label={label}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={SERIES_1} stopOpacity={0.18} />
              <stop offset="1" stopColor={SERIES_1} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tick={tick} tickLine={false} axisLine={false} tickFormatter={(v) => `${gel(v)}`} width={44} />
          <Tooltip cursor={{ stroke: AXIS, strokeDasharray: '3 3' }} content={<TooltipBox format={(v) => `${gel(v)} ₾`} />} />
          <Area type="monotone" dataKey="revenue" name={label} stroke={SERIES_1} strokeWidth={2} fill="url(#revFill)" activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyBarsChart({ data, labels }: { data: { label: string; revenue: number; expenses: number }[]; labels: { revenue: string; expenses: string; title: string; empty?: string } }) {
  if (labels.empty && data.every((d) => d.revenue === 0 && d.expenses === 0)) return <EmptyChart text={labels.empty} className="h-64" />;
  return (
    <div className="h-64 w-full" role="img" aria-label={labels.title}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={2} barCategoryGap="24%">
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
          <YAxis tick={tick} tickLine={false} axisLine={false} tickFormatter={(v) => `${gel(v)}`} width={48} />
          <Tooltip cursor={{ fill: 'rgb(0 0 0 / 0.04)' }} content={<TooltipBox format={(v) => `${gel(v)} ₾`} />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: TEXT }} />
          <Bar dataKey="revenue" name={labels.revenue} fill={SERIES_1} radius={[4, 4, 0, 0]} />
          <Bar dataKey="expenses" name={labels.expenses} fill={SERIES_2} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HourBarsChart({ data, label, empty }: { data: { hour: string; count: number }[]; label: string; empty?: string }) {
  if (empty && data.every((d) => d.count === 0)) return <EmptyChart text={empty} className="h-48" />;
  return (
    <div className="h-48 w-full" role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="18%">
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="hour" tick={tick} tickLine={false} axisLine={false} />
          <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
          <Tooltip cursor={{ fill: 'rgb(0 0 0 / 0.04)' }} content={<TooltipBox format={(v) => String(v)} />} />
          <Bar dataKey="count" name={label} fill={SERIES_1} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranked magnitude list (one hue). Values are labelled directly; no colour-only encoding. */

/** Shown instead of an axis-only plot when the period has no data. */
function EmptyChart({ text, className }: { text: string; className: string }) {
  return <p className={`grid place-items-center rounded-md border border-dashed border-border text-sm text-muted-foreground ${className}`}>{text}</p>;
}
