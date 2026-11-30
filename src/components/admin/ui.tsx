import * as React from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({ title, description, actions, back }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; back?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && <div className="mb-2">{back}</div>}
        <h1 className="text-[22px] leading-tight font-semibold sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = 'default', className }: { label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode; tone?: 'default' | 'success' | 'warning' | 'danger'; className?: string }) {
  return (
    <div className={cn('rounded-lg border border-border bg-background p-4', className)}>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className={cn('mt-1.5 text-[22px] leading-tight font-semibold tabular', tone === 'success' && 'text-success', tone === 'warning' && 'text-warning', tone === 'danger' && 'text-danger')}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Panel({ title, actions, children, className, bodyClassName }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn('min-w-0 rounded-lg border border-border bg-background', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border px-4 py-3">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {/* Wide content (tables, editors) scrolls inside the panel instead of widening the page. */}
      <div className={cn('min-w-0 overflow-x-auto p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export function KeyValue({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return (
    <dl className="grid gap-2 text-sm">
      {items.map(([k, v], i) => (
        <div key={i} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Pagination({ page, pageSize, total, baseQuery, labels }: { page: number; pageSize: number; total: number; baseQuery: Record<string, string | undefined>; labels: { prev: string; next: string; summary: string } }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const qs = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(baseQuery)) if (v) q.set(k, v);
    q.set('page', String(p));
    return `?${q.toString()}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
      <span>{labels.summary}</span>
      <div className="flex gap-2">
        {page > 1 ? (
          <a href={qs(page - 1)} className="rounded-md border border-border px-3 py-1.5 hover:bg-surface">
            {labels.prev}
          </a>
        ) : null}
        {page < pages ? (
          <a href={qs(page + 1)} className="rounded-md border border-border px-3 py-1.5 hover:bg-surface">
            {labels.next}
          </a>
        ) : null}
      </div>
    </div>
  );
}

export const filterField = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
